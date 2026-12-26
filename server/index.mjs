import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { connected, discover, searchHashtag } from './meta.mjs';
import { handlePhotoEdit, photoEditingConfigured } from './photo-edit-api.mjs';

const port = Number(process.env.PORT || 4173);

const client = new URL('../client/', import.meta.url);
const files = new Map([['/', ['index.html', 'text/html']]]);
function expose(type, paths) {
  for (const path of paths) files.set('/' + path, [path, type]);
}

expose('text/css', ['styles.css', 'thumbnails/thumbnails.css', 'photo-editor/photo-editor.css']);
expose('font/ttf', ['fonts/DynaPuff.ttf', 'fonts/Caveat.ttf']);
expose('text/javascript', [
  'app.mjs', 'shared/i18n.mjs', 'shared/ui.mjs',
  'discovery/view.mjs', 'library/reels.mjs', 'library/view.mjs',
  'planner/model.mjs', 'planner/view.mjs', 'photo-editor/photo-editor.mjs',
  'thumbnails/thumbnails.mjs', 'thumbnails/thumbnail-art.mjs', 'thumbnails/thumbnail-storage.mjs',
  'thumbnails/thumbnail-editor.mjs', 'thumbnails/thumbnail-styles.mjs', 'thumbnails/thumbnail-layers.mjs'
]);

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  const target = new URL(req.url, 'http://localhost');
  if (target.pathname === '/api/photo-edits' && req.method === 'POST') return handlePhotoEdit(req, res, json);
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
  if (target.pathname === '/api/status') return json(res, 200, { connected, photoEditingConfigured });
  if (target.pathname === '/api/creator' || target.pathname === '/api/hashtag') {
    if (!connected) return json(res, 503, { error: 'Meta discovery is not configured.' });
    const hashtag = target.pathname === '/api/hashtag';
    const handle = target.searchParams.get('handle') ?? '';
    const tag = target.searchParams.get('tag') ?? '';
    if (hashtag && !/^[\p{L}\p{M}\p{N}_]{1,100}$/u.test(tag)) {
      return json(res, 400, { error: 'Enter one hashtag without spaces.' });
    }
    if (!hashtag && !/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
      return json(res, 400, { error: 'Enter an Instagram username.' });
    }
    try {
      return json(res, 200, { reels: await (hashtag ? searchHashtag(tag) : discover(handle)) });
    } catch (error) {
      const message = error.message.startsWith('Meta ') ? error.message : 'Unable to reach Meta. Try again.';
      return json(res, 502, { error: message });
    }
  }
  const file = files.get(target.pathname);
  if (!file) return json(res, 404, { error: 'Page not found.' });
  try {
    const body = await readFile(new URL(file[0], client));
    res.writeHead(200, { 'Content-Type': `${file[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    json(res, 500, { error: 'Unable to load the app.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Reel Studio is running at http://127.0.0.1:${server.address().port}`));
