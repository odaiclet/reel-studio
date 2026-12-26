import { reelURL } from '../client/library/reels.mjs';

const { META_IG_USER_ID: account = '', META_ACCESS_TOKEN: token = '',
  META_GRAPH_VERSION: version = 'v27.0' } = process.env;
export const connected = /^\d+$/.test(account) && Boolean(token.trim()) && /^v\d+\.\d+$/.test(version);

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

export async function discover(handle) {
  const error = 'Meta could not load this creator. Check that the username belongs to a public professional account.';
  const data = await graph(account, {
    fields: `business_discovery.username(${handle}){username,media.limit(24){${videoFields},view_count}}`
  }, error);
  if (!data.business_discovery) throw new Error(error);
  const profile = data.business_discovery;
  return videos(profile.media?.data ?? [], profile.username || handle, `by @${handle}`);
}

export async function searchHashtag(tag) {
  const error = 'Meta could not search this hashtag. Check your app’s Instagram Public Content Access.';
  const result = await graph('ig_hashtag_search', { user_id: account, q: tag }, error);
  const id = result.data?.[0]?.id;
  if (!id) return [];
  if (!/^\d+$/.test(id)) throw new Error(error);
  const recent = await graph(`${id}/recent_media`, { user_id: account, fields: videoFields, limit: '40' }, error);
  return videos(recent.data ?? [], '', `tagged #${tag}`);
}
