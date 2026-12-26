const apiKey = process.env.OPENAI_API_KEY?.trim();
const model = process.env.OPENAI_IMAGE_MODEL?.trim() || 'gpt-image-2.6-flare';
const maxImage = 10 * 1024 * 1024;
const maxBody = Math.ceil(maxImage / 3) * 4 + 24_000;
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
let inProgress = false;

export const photoEditingConfigured = Boolean(apiKey);

class EditError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function photoMatches(type, image) {
  if (type === 'png') return image.subarray(0, 8).equals(pngSignature);
  if (type === 'jpeg') return image[0] === 255 && image[1] === 216 && image[2] === 255;
  return image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP';
}

async function readEdit(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new EditError(415, 'Send a photo and edit instructions.');
  }
  if (Number(req.headers['content-length']) > maxBody) {
    req.resume();
    throw new EditError(413, 'Choose an image up to 10 MB.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) {
      req.resume();
      throw new EditError(413, 'Choose an image up to 10 MB.');
    }
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new EditError(400, 'The photo edit request could not be read.');
  }
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > 2000) throw new EditError(400, 'Enter edit instructions up to 2,000 characters.');
  const match = typeof body.image === 'string' &&
    /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.image);
  if (!match) throw new EditError(400, 'Choose a PNG, JPEG, or WebP image.');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > maxImage) throw new EditError(413, 'Choose an image up to 10 MB.');
  if (!photoMatches(match[1], bytes)) throw new EditError(400, 'The file contents do not match its image type.');
  return { prompt, photo: body.image };
}

function providerError(response, data) {
  const code = data?.error?.code;
  if (response.status === 401 || response.status === 403 || code === 'model_not_found') {
    return new EditError(502, 'OpenAI denied access. Check the server API key and the project’s image model access.');
  }
  if (response.status === 429) {
    return new EditError(429, code === 'insufficient_quota'
      ? 'The OpenAI API project is out of quota. Check its billing settings.'
      : 'OpenAI is rate limiting image edits. Try again in a moment.');
  }
  if (['content_policy_violation', 'moderation_blocked'].includes(code)) {
    return new EditError(422, 'OpenAI could not process this image and edit request. Try revising the instructions.');
  }
  if (response.status === 400) return new EditError(422, 'OpenAI could not read this image or edit request. Try a different photo or shorter instructions.');
  return new EditError(502, 'OpenAI could not generate an edited photo. Try again.');
}

export async function handlePhotoEdit(req, res, json) {
  const origin = req.headers.origin;
  const port = req.socket.localPort;
  if (![ `http://127.0.0.1:${port}`, `http://localhost:${port}` ].includes(origin)) {
    return json(res, 403, { error: 'Open Photo editor from Reel Studio to generate an edit.' });
  }
  if (!photoEditingConfigured) return json(res, 503, { error: 'OpenAI image editing is not configured on this server.' });
  if (inProgress) return json(res, 409, { error: 'An image edit is already running. Wait for it to finish.' });
  inProgress = true;
  try {
    const { prompt, photo } = await readEdit(req);
    const response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model, images: [{ image_url: photo }], prompt: 'Edit the provided photo. Preserve elements the user did not ask to change.\n\nRequested edits:\n' + prompt,
        output_format: 'png', size: 'auto', quality: 'medium', n: 1, store: false
      }),
      signal: AbortSignal.timeout(240_000)
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw providerError(response, data);
    const encoded = data?.data?.[0]?.b64_json;
    const image = Buffer.from(typeof encoded === 'string' ? encoded : '', 'base64');
    if (!photoMatches('png', image)) throw new EditError(502, 'OpenAI did not return a PNG. Try again.');
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': image.length, 'Cache-Control': 'no-store' });
    res.end(image);
  } catch (error) {
    const timeout = error.name === 'TimeoutError';
    json(res, error.status || (timeout ? 504 : 502), {
      error: error.status ? error.message : timeout ? 'The image edit timed out. Try again.' : 'Could not reach OpenAI. Try again.'
    });
  } finally {
    inProgress = false;
  }
}
