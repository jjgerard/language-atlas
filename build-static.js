// Builds the GitHub Pages copy of the atlas into dist/.
//
//     node assemble.js && node build-static.js
//
// Pages serves files and nothing else, so the two read endpoints are computed
// here, once, and written out as JSON. The submission form, the review
// dashboard and the unlisted patterns archive need the server and are left out.
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = process.env.BASE_PATH || '/language-atlas/';
const PUBLIC = path.join(__dirname, 'public');
const OUT = path.join(__dirname, 'dist');

// Always seed a fresh database from data/*.json. A local data/atlas.db keeps
// its first seed forever, and publishing from it would ship stale entries.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-static-'));
process.env.DB_PATH = path.join(tmp, 'static.db');

const { getPayload } = require('./src/catalog');
const { computeTrends } = require('./src/trends');
const { LIVE } = require('./src/domains');

const NEEDS_SERVER = new Set(['admin.html', 'submit.html', 'patterns-archive.html', 'explore-panel.js']);

function write(rel, text) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

// Pages are written for a site at "/". A project site lives under /<repo>/, so
// every root-absolute address in the HTML and JS gets that prefix.
function rebase(text) {
  return text
    .replace(/(["'`])\/api\/(atlas|trends)(?![\w.])/g, '$1/api/$2.json')
    .replace(/fetch\('api\/atlas'\)/g, "fetch('api/atlas.json')")
    // A map reads its domain off the address, which now has the prefix on it.
    .replace(/location\.pathname\.replace\(\/\^\\\/\|\\\/\$\/g, ''\)/g,
      "location.pathname.replace(/\\/$/, '').split('/').pop().replace(/\\.html$/, '')")
    .replace(/((?:href|src)=["'])\/(?!\/)/g, `$1${BASE}`)
    .replace(/(fetch\(|from )(["'`])\/(?!\/)/g, `$1$2${BASE}`);
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const item of fs.readdirSync(PUBLIC, { withFileTypes: true })) {
  if (NEEDS_SERVER.has(item.name)) continue;
  const from = path.join(PUBLIC, item.name);
  if (item.isFile() && /\.(html|js)$/.test(item.name)) write(item.name, rebase(fs.readFileSync(from, 'utf8')));
  else fs.cpSync(from, path.join(OUT, item.name), { recursive: true });
}

const payload = getPayload();
write('api/atlas.json', JSON.stringify(payload));
write('api/trends.json', JSON.stringify(computeTrends(payload)));

// The server gave each map, and a few aliases, their own address. Pages serves
// /eal from eal.html, so each one becomes a file.
const copy = (from, to) => write(to, fs.readFileSync(path.join(OUT, from), 'utf8'));
for (const d of LIVE) copy('map.html', `${d.id}.html`);
copy('views.html', 'views/table.html');
copy('index.html', '404.html');
write('explore.html', `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${BASE}patterns"><a href="${BASE}patterns">Patterns</a>\n`);
write('.nojekyll', '');

console.log(`dist/ built for ${BASE}: ${payload.domains.length} domains`);
// Windows holds the database open until the process exits; a temp folder left
// behind is not worth failing a finished build over.
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
