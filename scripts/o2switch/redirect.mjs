import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const production = 'https://nightshift.starbugstone.com/';
const preprod = 'https://preprod.nightshift.starbugstone.com/';

export async function prepareRedirects(tips, directory, request = fetch) {
  for (const [branch, base] of [['main', production], ['preprod', preprod]]) {
    const sha = tips.split('\n').find(line => line.endsWith('\trefs/heads/' + branch))?.split('\t')[0];
    const get = async path => {
      const response = await request(base + path, { redirect: 'error', signal: AbortSignal.timeout(15000), cache: 'no-store' });
      if (!response.ok) throw new Error(`Unavailable: ${base}${path}`);
      return response.text();
    };
    if (!sha || !/^[a-f0-9]{40}$/.test(sha) || !(await get('release.txt')).startsWith(sha + '-')
        || !(await get('')).includes('<canvas id="game"')) {
      throw new Error(`Expected the current ${branch} game on ${base}`);
    }
  }

  for (const [prefix, base] of [['', production], ['preprod', preprod], ['pixi', preprod]]) {
    mkdirSync(join(directory, prefix), { recursive: true });
    for (const page of ['index.html', 'how-its-made.html']) {
      const url = base + (page === 'index.html' ? '' : page);
      writeFileSync(join(directory, prefix, page), `<!doctype html>
<meta charset="utf-8">
<title>Night Shift</title>
<link rel="canonical" href="${url}">
<script>location.replace("${url}" + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0;url=${url}">
<a href="${url}">Night Shift</a>
`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await prepareRedirects(readFileSync(process.argv[2], 'utf8'), process.argv[3]);
}
