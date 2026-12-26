import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readdirSync } from 'node:fs';
import { currentPillar } from '../client/library/reels.mjs';
import { draftPlan, scriptPrompt } from '../client/planner/model.mjs';
import { defaultBrand } from '../client/thumbnails/thumbnail-art.mjs';

test('new workspaces are neutral and prompts use the selected profile', () => {
  assert.equal(defaultBrand.name, '');
  const plan = draftPlan([], undefined, 'Pottery');
  assert.equal(plan.length, 3);
  for (const post of plan) {
    assert.match(post.idea, /Pottery/);
    assert.doesNotMatch(scriptPrompt(post), /odaiclet|tierra|latina|kim\b/i);
    const prompt = scriptPrompt(post, { name: 'Clay Co', niche: 'Ceramics', voice: 'Playful' });
    for (const value of ['Clay Co', 'Ceramics', 'Playful']) assert.ok(prompt.includes(value));
  }
  assert.equal(currentPillar('Hazlo tú'), 'Tutorial');
  assert.equal(currentPillar('Custom'), 'Custom');
});

function modules(folder) {
  return readdirSync(folder, { recursive: true })
    .filter(name => name.endsWith('.mjs'))
    .map(name => folder + '/' + name.replaceAll('\\', '/'));
}

test('saved Reels flow into the matching weekly slot', () => {
  const reel = { url: 'https://www.instagram.com/reel/sample/', angle: 'Granola', pillar: 'Hazlo tú' };
  const plan = draftPlan([reel]);
  assert.equal(plan[1].idea, reel.angle);
  assert.equal(plan[1].source, reel.url);
});

test('every app module parses', () => {
  for (const file of [...modules('client'), ...modules('server')]) {
    execFileSync(process.execPath, ['--check', file]);
  }
});

test('standalone server works without credentials and serves only public files', { timeout: 15000 }, async t => {
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: { PORT: '0', ...(process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot } : {}) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  t.after(() => child.kill());
  const [line] = await once(child.stdout, 'data');
  const base = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const get = path => fetch(base + path);
  const html = await (await get('/')).text();
  assert.match(html, /Created by <a href="https:\/\/www.instagram.com\/odaiclet\/"[^>]*>Odaiclet<\/a>/);
  assert.deepEqual(await (await get('/api/status')).json(), { connected: false, photoEditingConfigured: false });
  const scripts = modules('client').map(file => file.slice('client'.length));
  const styles = [...html.matchAll(/rel="stylesheet" href="([^"]+)"/g)].map(match => match[1]);
  for (const path of [...scripts, ...styles, '/fonts/Caveat.ttf', '/fonts/DynaPuff.ttf']) {
    const result = await get(path);
    assert.equal(result.status, 200, path);
    assert.ok((await result.arrayBuffer()).byteLength > 0, path);
  }
  for (const path of ['/.env', '/.env.example', '/.git/config', '/server/index.mjs', '/server/meta.mjs', '/server/photo-edit-api.mjs']) {
    assert.equal((await get(path)).status, 404);
  }
});
