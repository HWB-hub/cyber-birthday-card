const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 8765;
const ROOT = __dirname;

const apiHandlers = {
  '/api/admin': require('./api/admin'),
  '/api/publish': require('./api/publish'),
  '/api/card': require('./api/card')
};

function enhanceRes(res) {
  res.status = code => { res.statusCode = code; return res; };
  res.json = obj => {
    if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, `http://localhost:${PORT}`);
  const handler = apiHandlers[u.pathname];
  if (handler) {
    req.query = Object.fromEntries(u.searchParams.entries());
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 2e6) req.destroy(); });
    req.on('end', async () => {
      try { req.body = raw ? JSON.parse(raw) : {}; } catch (e) { req.body = {}; }
      try { await handler(req, enhanceRes(res)); }
      catch (err) { enhanceRes(res).status(500).json({ ok: false, error: err.message }); }
    });
    return;
  }

  let filePath = u.pathname === '/' ? 'index.html' : u.pathname.replace(/^\/+/, '');
  const full = path.join(ROOT, filePath);
  if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end('Not Found'); return;
  }
  const ext = path.extname(full).toLowerCase();
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.md': 'text/plain; charset=utf-8' }[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, () => console.log(`Cyber card server running at http://localhost:${PORT}`));
