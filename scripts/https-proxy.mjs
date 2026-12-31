import fs from 'fs';
import https from 'https';
import http from 'http';
import path from 'path';

const TARGET_HOST = '127.0.0.1';
const TARGET_PORT = Number(process.env.TARGET_PORT || 3000);
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443);

const certPath = path.resolve('certificates/cert.pem');
const keyPath = path.resolve('certificates/key.pem');

const options = {
  key: fs.readFileSync(keyPath),
  cert: fs.readFileSync(certPath),
};

const server = https.createServer(options, (req, res) => {
  const proxyReq = http.request(
    {
      hostname: TARGET_HOST,
      port: TARGET_PORT,
      path: req.url,
      method: req.method,
      headers: {
        ...req.headers,
        'x-forwarded-proto': 'https',
        'x-forwarded-host': req.headers.host || '',
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on('error', (err) => {
    res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end(`HTTPS proxy error: ${err.message}`);
  });

  req.pipe(proxyReq, { end: true });
});

server.listen(HTTPS_PORT, '0.0.0.0', () => {
  console.log(`HTTPS proxy listening on https://0.0.0.0:${HTTPS_PORT} -> http://${TARGET_HOST}:${TARGET_PORT}`);
});
