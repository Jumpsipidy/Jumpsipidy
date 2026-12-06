import fs from 'node:fs/promises';

const USER = 'Jumpsipidy';
const README_PATH = 'README.md';
const TOKEN = process.env.GITHUB_TOKEN || '';

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'jumpsipidy-profile-updater',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function ghJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

function makeBar(pct, width = 26) {
  const filled = Math.round((pct / 100) * width);
  return '█'.repeat(Math.max(1, filled)) + '░'.repeat(Math.max(0, width - Math.max(1, filled)));
}

async function main() {
  const repos = await ghJson(`https://api.github.com/users/${USER}/repos?type=owner&per_page=100`);
  const ownPublic = repos.filter((r) => !r.private && !r.fork && r.name.toLowerCase() !== USER.toLowerCase());

  const totals = new Map();
  for (const repo of ownPublic) {
    const langs = await ghJson(repo.languages_url);
    for (const [lang, bytes] of Object.entries(langs)) {
      totals.set(lang, (totals.get(lang) || 0) + bytes);
    }
  }

  const totalBytes = [...totals.values()].reduce((a, b) => a + b, 0) || 1;
  const top = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const lines = top.map(([lang, bytes]) => {
    const pct = (bytes / totalBytes) * 100;
    const nameCol = lang.padEnd(14, ' ');
    const bar = makeBar(pct, 26);
    const pctCol = `${pct.toFixed(1).padStart(5, ' ')} %`;
    return `${nameCol} ${bar}   ${pctCol}`;
  });

  const block = [
    '<!-- LANG_STATS:START -->',
    '```text',
    ...lines,
    '```',
    '<!-- LANG_STATS:END -->',
  ].join('\n');

  const now = new Date().toISOString().slice(0, 10);
  const updatedBlock = `<!-- UPDATED:START -->Last refreshed automatically on ${now} via GitHub Actions<!-- UPDATED:END -->`;

  let md = await fs.readFile(README_PATH, 'utf8');
  md = md.replace(/<!-- LANG_STATS:START -->[\s\S]*?<!-- LANG_STATS:END -->/, block);
  md = md.replace(/<!-- UPDATED:START -->[\s\S]*?<!-- UPDATED:END -->/, updatedBlock);
  await fs.writeFile(README_PATH, md, 'utf8');
  console.log('Updated README.md with live public language stats:\n' + lines.join('\n'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
