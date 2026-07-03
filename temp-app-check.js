const express = require('express');
const cors = require('cors');
require('./src/config/db');
const shipmentRoutes = require('./src/routes/shipmentRoutes');
const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use('/', shipmentRoutes);
app.get('/health', (req, res) => res.json({ success: true, message: 'ok' }));
const server = app.listen(3102, () => {
  const http = require('http');
  http.get('http://localhost:3102/api/chutes/profiles', (res) => {
    console.log('STATUS', res.statusCode);
    let data='';
    res.on('data', c=> data += c);
    res.on('end', () => {
      console.log('BODY', data);
      server.close(() => process.exit(res.statusCode === 200 ? 0 : 1));
    });
  }).on('error', err => { console.error('ERR', err.message); server.close(()=>process.exit(1)); });
});
