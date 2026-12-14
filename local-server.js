'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname;
const HOST = '127.0.0.1';
const BASE_PORT = parseInt(process.env.PORT || '8080', 10);
const SHOULD_OPEN = process.argv.includes('--open');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'video/ogg',
  '.mov': 'video/quicktime',
  '.m4v': 'video/x-m4v'
};

function safeResolve(urlPath) {
  let reqPath = '/';
  try {
    reqPath = decodeURIComponent(String(urlPath || '/').split('?')[0]);
  } catch {
    return null;
  }
  if (reqPath === '/') reqPath = '/index.html';
  const rel = reqPath.replace(/^\/+/, '');
  const full = path.resolve(ROOT, rel);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return full;
}

function openBrowser(url) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {}
}

function checkExistingPortal(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: HOST, port, path: '/index.html', timeout: 800 }, (res) => {
      const tag = res.headers['x-portal-app'];
      res.resume();
      resolve(tag === 'mgr-assessment');
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
  });
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Method Not Allowed');
    }
    const filePath = safeResolve(req.url);
    if (!filePath) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Forbidden');
    }
    fs.stat(filePath, (err, st) => {
      if (err || !st.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME[ext] || 'application/octet-stream';
      const commonHeaders = {
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
        'X-Portal-App': 'mgr-assessment'
      };
      const range = req.headers.range;
      if (range && st.size > 0) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (m) {
          const start = m[1] ? parseInt(m[1], 10) : 0;
          let end = m[2] ? parseInt(m[2], 10) : st.size - 1;
          if (isNaN(start) || start >= st.size || end < start) {
            res.writeHead(416, { 'Content-Range': 'bytes */' + st.size });
            return res.end();
          }
          end = Math.min(end, st.size - 1);
          res.writeHead(206, {
            ...commonHeaders,
            'Content-Range': `bytes ${start}-${end}/${st.size}`,
            'Content-Length': end - start + 1
          });
          if (req.method === 'HEAD') return res.end();
          return fs.createReadStream(filePath, { start, end }).pipe(res);
        }
      }
      res.writeHead(200, {
        ...commonHeaders,
        'Content-Length': st.size
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(filePath).pipe(res);
    });
  });
}

async function start(port, maxAttempts = 10) {
  if (await checkExistingPortal(port)) {
    const url = `http://${HOST}:${port}/index.html`;
    console.log(`Server sudah aktif di ${url}`);
    if (SHOULD_OPEN) openBrowser(url);
    return;
  }
  const server = createServer();
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && maxAttempts > 1) {
      start(port + 1, maxAttempts - 1);
      return;
    }
    console.error('Gagal menjalankan server:', err && err.message ? err.message : err);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}/index.html`;
    console.log('===============================================');
    console.log(' Portal Asesmen L&D - Server Lokal Aktif');
    console.log(' URL Portal : ' + url);
    console.log(' URL Admin  : ' + `http://${HOST}:${port}/admin.html`);
    console.log('===============================================');
    console.log('Biarkan jendela ini tetap terbuka selama menggunakan portal.');
    console.log('Tekan Ctrl+C atau tutup jendela ini untuk menghentikan server.');
    if (SHOULD_OPEN) openBrowser(url);
  });
}

start(BASE_PORT);
