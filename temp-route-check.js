const express = require('express');
const router = require('./src/routes/shipmentRoutes');
const app = express();
app.use('/', router);

const server = app.listen(3101, () => {
  const http = require('http');
  http.get('http://localhost:3101/api/chutes/profiles', (res) => {
    console.log('STATUS', res.statusCode);
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('BODY', data.slice(0, 300));
      server.close(() => process.exit(res.statusCode === 200 ? 0 : 1));
    });
  }).on('error', (err) => {
    console.error('ERR', err.message);
    server.close(() => process.exit(1));
  });
});
