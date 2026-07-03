require('dotenv').config();
const axios = require('axios');

(async () => {
  const wbn = '1490836680977265';
  const apiBase = process.env.DELHIVERY_API_URL || 'https://liss-bk.delhivery.com/search/INHRAXHE';
  const apiUrl = apiBase.replace(/\/+$/,'') + `/${encodeURIComponent(wbn)}`;
  const token = process.env.DELHIVERY_TOKEN || '';
  const headers = { Accept: 'application/json' };
  if (token && token.trim() !== '') headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;

  console.log('Direct Delhivery GET', apiUrl);
  try {
    const res = await axios.get(apiUrl, { headers, timeout: 10000 });
    console.log('Status:', res.status);
    console.log('Body:', typeof res.data === 'object' ? JSON.stringify(res.data, null, 2) : String(res.data).slice(0, 200));
  } catch (err) {
    console.error('Error:', err.message);
    if (err.response) {
      console.error('Response status:', err.response.status);
      console.error('Response data:', typeof err.response.data === 'object' ? JSON.stringify(err.response.data, null, 2) : String(err.response.data).slice(0, 500));
    }
  }
})();
