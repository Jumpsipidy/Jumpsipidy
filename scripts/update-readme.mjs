import fs from 'node:fs/promises';

const USER = 'Jumpsipidy';
const README_PATH = 'README.md';
const TOKEN = process.env.GITHUB_TOKEN || '';

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'jumpsipidy-profile-updater',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

const LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Astro: '#ff5a03',
  Go: '#00add8',
  Java: '#b07219',
  PLpgSQL: '#336791',
  CSS: '#663399',
  HTML: '#e34c26',
  Kotlin: '#a97bff',
  'C#': '#178600',
  Shell: '#89e051',
  PowerShell: '#012456',
};

async function ghJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeBar(pct, width = 26) {
  const filled = Math.round((pct / 100) * width);
  return '█'.repeat(Math.max(1, filled)) + '░'.repeat(Math.max(0, width - Math.max(1, filled)));
}

function buildStatsSvg(theme, metrics, topLangs, updatedDate) {
  const isDark = theme === 'dark';
  const bg = isDark ? '#0d1117' : '#ffffff';
  const panel = isDark ? '#131b26' : '#f5f6f3';
  const border = isDark ? '#253242' : '#d4dce3';
  const ink = isDark ? '#eef2f6' : '#0f141a';
  const muted = isDark ? '#8b9bb0' : '#516072';
  const accent = isDark ? '#6392ff' : '#1748d8';
  const track = isDark ? '#1e293b' : '#dfe5ec';

  const barWidth = 370;
  let barCursor = 0;
  const barSegments = topLangs
    .map(([lang, pct]) => {
      const w = Math.max(4, Math.round((pct / 100) * barWidth));
      const x = barCursor;
      barCursor += w;
      const color = LANG_COLORS[lang] || accent;
      return `<rect x="${x}" y="0" width="${w}" height="10" fill="${color}" />`;
    })
    .join('\n      ');

  const langRows = topLangs
    .map(([lang, pct], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 190;
      const y = row * 28;
      const color = LANG_COLORS[lang] || accent;
      return `
      <g transform="translate(${x}, ${y})">
        <rect width="10" height="10" rx="2" y="2" fill="${color}"/>
        <text x="18" y="11" fill="${ink}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13" font-weight="600">${escapeXml(lang)}</text>
        <text x="172" y="11" text-anchor="end" fill="${muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12">${pct.toFixed(1)}%</text>
      </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 205" width="960" height="205" role="img" aria-label="Jumpsipidy live GitHub overview">
  <rect width="960" height="205" rx="14" fill="${bg}" stroke="${border}"/>

  <!-- Left panel: Live GitHub & Creator Telemetry -->
  <g transform="translate(24, 22)">
    <text x="0" y="14" fill="${muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600">PROFILE TELEMETRY · LIVE FROM GITHUB API</text>

    <g transform="translate(0, 30)">
      <rect width="205" height="62" rx="9" fill="${panel}" stroke="${border}"/>
      <text x="16" y="24" fill="${muted}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5">Public Repositories</text>
      <text x="16" y="49" fill="${ink}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22" font-weight="700">${metrics.publicRepos}</text>

      <rect x="218" width="205" height="62" rx="9" fill="${panel}" stroke="${border}"/>
      <text x="234" y="24" fill="${muted}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5">Flagship Production</text>
      <text x="234" y="48" fill="${accent}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700">v2.9.0 Live</text>
    </g>

    <g transform="translate(0, 104)">
      <rect width="205" height="62" rx="9" fill="${panel}" stroke="${border}"/>
      <text x="16" y="24" fill="${muted}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5">Stars / Followers</text>
      <text x="16" y="49" fill="${ink}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="20" font-weight="700">${metrics.totalStars} / ${metrics.followers}</text>

      <rect x="218" width="205" height="62" rx="9" fill="${panel}" stroke="${border}"/>
      <text x="234" y="24" fill="${muted}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="11.5">Workflow &amp; OS</text>
      <text x="234" y="48" fill="${ink}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="600">Linux + Win · AI</text>
    </g>
  </g>

  <!-- Vertical divider -->
  <line x1="480" y1="22" x2="480" y2="183" stroke="${border}"/>

  <!-- Right panel: Public Code Breakdown -->
  <g transform="translate(508, 22)">
    <text x="0" y="14" fill="${muted}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600">PUBLIC CODE BREAKDOWN · ${updatedDate}</text>

    <g transform="translate(0, 34)">
      <clipPath id="bar-clip-${theme}"><rect width="${barWidth}" height="10" rx="5"/></clipPath>
      <rect width="${barWidth}" height="10" rx="5" fill="${track}"/>
      <g clip-path="url(#bar-clip-${theme})">
      ${barSegments}
      </g>
    </g>

    <g transform="translate(0, 64)">
      ${langRows}
    </g>
  </g>
</svg>
`;
}

async function main() {
  const [user, repos, events] = await Promise.all([
    ghJson(`https://api.github.com/users/${USER}`),
    ghJson(`https://api.github.com/users/${USER}/repos?type=owner&per_page=100`),
    ghJson(`https://api.github.com/users/${USER}/events/public?per_page=30`),
  ]);

  const ownPublic = repos.filter((r) => !r.private && !r.fork && r.name.toLowerCase() !== USER.toLowerCase());
  const totalStars = ownPublic.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

  const totals = new Map();
  for (const repo of ownPublic) {
    const langs = await ghJson(repo.languages_url);
    for (const [lang, bytes] of Object.entries(langs)) {
      totals.set(lang, (totals.get(lang) || 0) + bytes);
    }
  }

  const totalBytes = [...totals.values()].reduce((a, b) => a + b, 0) || 1;
  const topLangs = [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([lang, bytes]) => [lang, (bytes / totalBytes) * 100]);

  const updatedDate = new Date().toISOString().slice(0, 10);
  const metrics = {
    publicRepos: user.public_repos ?? ownPublic.length,
    totalStars,
    followers: user.followers ?? 0,
  };

  await fs.writeFile('assets/stats-dark.svg', buildStatsSvg('dark', metrics, topLangs, updatedDate), 'utf8');
  await fs.writeFile('assets/stats-light.svg', buildStatsSvg('light', metrics, topLangs, updatedDate), 'utf8');

  const lines = topLangs.map(([lang, pct]) => {
    const nameCol = lang.padEnd(14, ' ');
    const bar = makeBar(pct, 26);
    const pctCol = `${pct.toFixed(1).padStart(5, ' ')} %`;
    return `${nameCol} ${bar}   ${pctCol}`;
  });

  const langBlock = ['<!-- LANG_STATS:START -->', '```text', ...lines, '```', '<!-- LANG_STATS:END -->'].join('\n');

  // Build concise recent public activity bullets
  const seenRepos = new Set();
  const activityLines = [];
  for (const ev of events) {
    if (activityLines.length >= 5) break;
    const repoName = ev.repo?.name;
    if (!repoName || repoName.toLowerCase() === `${USER.toLowerCase()}/${USER.toLowerCase()}`) continue;
    const date = (ev.created_at || '').slice(0, 10);
    let action = '';
    if (ev.type === 'PushEvent') {
      const msg = ev.payload?.commits?.[0]?.message?.split('\n')[0];
      action = msg ? `Pushed to **[${repoName}](https://github.com/${repoName})** — ${msg}` : `Pushed updates to **[${repoName}](https://github.com/${repoName})**`;
    } else if (ev.type === 'CreateEvent') {
      action = `Created ${ev.payload?.ref_type || 'branch'} in **[${repoName}](https://github.com/${repoName})**`;
    } else if (ev.type === 'ReleaseEvent') {
      action = `Published release in **[${repoName}](https://github.com/${repoName})**`;
    } else if (ev.type === 'PullRequestEvent' && ev.payload?.action) {
      action = `${ev.payload.action} PR in **[${repoName}](https://github.com/${repoName})**`;
    } else {
      continue;
    }
    const key = `${date}:${repoName}:${ev.type}`;
    if (seenRepos.has(key)) continue;
    seenRepos.add(key);
    activityLines.push(`- \`${date}\` — ${action}`);
  }

  const activityBlock = [
    '<!-- RECENT_ACTIVITY:START -->',
    ...(activityLines.length > 0 ? activityLines : [`- \`${updatedDate}\` — Building at **[jumpsipidy.online](https://jumpsipidy.online)**`]),
    '<!-- RECENT_ACTIVITY:END -->',
  ].join('\n');

  const updatedBlock = `<!-- UPDATED:START -->Auto-refreshed daily via GitHub Actions · Last sync: ${updatedDate}<!-- UPDATED:END -->`;

  let md = await fs.readFile(README_PATH, 'utf8');
  md = md.replace(/<!-- LANG_STATS:START -->[\s\S]*?<!-- LANG_STATS:END -->/, langBlock);
  md = md.replace(/<!-- RECENT_ACTIVITY:START -->[\s\S]*?<!-- RECENT_ACTIVITY:END -->/, activityBlock);
  md = md.replace(/<!-- UPDATED:START -->[\s\S]*?<!-- UPDATED:END -->/, updatedBlock);
  await fs.writeFile(README_PATH, md, 'utf8');
  console.log('Refreshed stats SVGs, language bars, and recent activity feed.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
