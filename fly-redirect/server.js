// Tiny redirect-only server for the retired Fly.io deployment.
// Sends every address to the same page on the GitHub Pages copy.
const http = require('http');

const BASE = 'https://jjgerard.github.io/language-atlas';

// The form, the dashboard and the API have no static equivalent.
function target(url) {
  if (/^\/(submit|admin)\b/.test(url)) return BASE + '/about#who-built-this';
  if (url.startsWith('/api/') || url.startsWith('/patterns-archive')) return BASE + '/patterns';
  return BASE + (url.startsWith('/') ? url : '/' + url);
}

http
  .createServer((req, res) => {
    res.writeHead(301, { Location: target(req.url), 'Cache-Control': 'public, max-age=86400' });
    res.end();
  })
  .listen(process.env.PORT || 3000, '0.0.0.0');
