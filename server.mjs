import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { reelURL } from './model.mjs';
import { handlePhotoEdit, photoEditingConfigured } from './photo-edit-api.mjs';

const port = Number(process.env.PORT || 4173);
const { META_IG_USER_ID: account = '', META_ACCESS_TOKEN: token = '',
  META_GRAPH_VERSION: version = 'v27.0' } = process.env;
const connected = /^\d+$/.test(account) && Boolean(token.trim()) && /^v\d+\.\d+$/.test(version);
const files = new Map([
  ['/', ['index.html', 'text/html']], ['/styles.css', ['styles.css', 'text/css']],
  ['/app.mjs', ['app.mjs', 'text/javascript']], ['/model.mjs', ['model.mjs', 'text/javascript']],
  ['/i18n.mjs', ['i18n.mjs', 'text/javascript']],
  ['/thumbnails.css', ['thumbnails.css', 'text/css']],
  ['/photo-editor.css', ['photo-editor.css', 'text/css']],
  ['/photo-editor.mjs', ['photo-editor.mjs', 'text/javascript']],
  ...['thumbnails.mjs', 'thumbnail-art.mjs', 'thumbnail-storage.mjs', 'thumbnail-editor.mjs', 'thumbnail-styles.mjs',
    'thumbnail-layers.mjs'].map(name => ['/' + name, [name, 'text/javascript']]),
  ...['DynaPuff.ttf', 'Caveat.ttf'].map(name => ['/fonts/' + name, ['fonts/' + name, 'font/ttf']])
]);

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function metric(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

const videoFields = 'caption,media_type,permalink,timestamp,like_count,comments_count';

async function graph(path, params, errorMessage) {
  const endpoint = new URL(`https://graph.facebook.com/${version}/${path}`);
  endpoint.search = new URLSearchParams(params);
  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(12_000)
  });
  const data = await response.json();
  if (!response.ok || data.error) {
    const code = data.error?.code;
    throw new Error(code === 190 ? 'Meta rejected the access token. Check or renew it.'
      : code === 10 || code === 200 ? 'Meta denied access. Check your app and account permissions.'
      : errorMessage);
  }
  return data;
}

function videos(posts, creator, label) {
  return posts.filter(post => post.media_type === 'VIDEO').flatMap(post => {
    const url = reelURL(post.permalink);
    if (!url) return [];
    const caption = (post.caption ?? '').trim();
    return [{
      url, creator, title: caption.split('\n')[0].slice(0, 100) || `Video ${label}`,
      caption, published: post.timestamp?.slice(0, 10) ?? '', likes: metric(post.like_count),
      comments: metric(post.comments_count), views: metric(post.view_count), origin: 'Meta'
    }];
  });
}

async function discover(handle) {
  const error = 'Meta could not load this creator. Check that the username belongs to a public professional account.';
  const data = await graph(account, {
    fields: `business_discovery.username(${handle}){username,media.limit(24){${videoFields},view_count}}`
  }, error);
  if (!data.business_discovery) throw new Error(error);
  const profile = data.business_discovery;
  return videos(profile.media?.data ?? [], profile.username || handle, `by @${handle}`);
}

async function searchHashtag(tag) {
  const error = 'Meta could not search this hashtag. Check your app’s Instagram Public Content Access.';
  const result = await graph('ig_hashtag_search', { user_id: account, q: tag }, error);
  const id = result.data?.[0]?.id;
  if (!id) return [];
  if (!/^\d+$/.test(id)) throw new Error(error);
  const recent = await graph(`${id}/recent_media`, { user_id: account, fields: videoFields, limit: '40' }, error);
  return videos(recent.data ?? [], '', `tagged #${tag}`);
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
    const body = await readFile(new URL(file[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': `${file[1]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    json(res, 500, { error: 'Unable to load the app.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Reel Studio is running at http://127.0.0.1:${server.address().port}`));
