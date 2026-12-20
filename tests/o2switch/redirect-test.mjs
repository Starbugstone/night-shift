import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { prepareRedirects } from '../../scripts/o2switch/redirect.mjs';

test('cutover requires both current games and preserves old links', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'night-shift-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const directory = join(temp, 'site');
  const main = 'a'.repeat(40);
  const preprod = 'b'.repeat(40);
  const tips = `${main}\trefs/heads/main\n${preprod}\trefs/heads/preprod\n`;
  const request = async url => new Response(url.endsWith('release.txt')
    ? (url.includes('//preprod.') ? preprod : main) + '-20261220000000-12345678'
    : '<canvas id="game"></canvas>');
  for (const sha of [main, preprod]) {
    await assert.rejects(prepareRedirects(tips.replace(sha, 'c'.repeat(40)), directory, request), /Expected/);
  }
  await assert.rejects(prepareRedirects(tips, directory, async () => new Response('', { status: 503 })), /Unavailable/);
  assert.equal(existsSync(directory), false);
  await prepareRedirects(tips, directory, request);
  for (const prefix of ['', 'preprod', 'pixi']) {
    for (const page of ['index.html', 'how-its-made.html']) {
      const url = 'https://' + (prefix ? 'preprod.' : '') + 'nightshift.starbugstone.com/' + (page === 'index.html' ? '' : page);
      const html = readFileSync(join(directory, prefix, page), 'utf8');
      assert.ok(html.includes(`content="0;url=${url}"`));
      let destination;
      runInNewContext(html.match(/<script>(.*)<\/script>/)[1], {
        location: { search: '?film=intro', hash: '#part', replace: value => { destination = value; } },
      });
      assert.equal(destination, url + '?film=intro#part');
    }
  }
});
