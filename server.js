const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3300;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.ico':  'image/x-icon',
  '.json': 'application/json',
};

const server = http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = path.join(ROOT, urlPath);

  // 디렉토리 traversal 방지
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    const contentType = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🐾 동물 원정대 서버 시작!`);
  console.log(`   로컬: http://localhost:${PORT}`);
  console.log(`   외부: http://16.176.155.181:${PORT}`);
  console.log(`   시작 시각: ${new Date().toLocaleString('ko-KR')}`);
});

server.on('error', (err) => {
  console.error('서버 오류:', err.message);
  process.exit(1);
});
