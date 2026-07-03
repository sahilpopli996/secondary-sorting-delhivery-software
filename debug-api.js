require('dotenv').config();
const axios = require('axios');

(async () => {
  const token = process.env.DELHIVERY_TOKEN || '';
  const apiUrl = process.env.DELHIVERY_API_URL || 'https://hq.delhivery.com/api/p/search';
  console.log('TOKEN_PREFIX', token.slice(0, 20));
  console.log('TOKEN_LEN', token.length);
  console.log('API_URL', apiUrl);

  const authModes = [
    token.startsWith('Bearer ') ? token : `Bearer ${token}`,
    token.startsWith('Token ') ? token : `Token ${token.replace(/^Bearer\s+/i, '')}`,
  ];

  for (const authorization of authModes) {
    try {
      console.log('\nTRY AUTH', authorization.slice(0, 30));
      const res = await axios.get(apiUrl, {
        params: { wbns: '119201315891' },
        headers: {
          Authorization: authorization,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        timeout: 20000
      });
      console.log('STATUS', res.status);
      console.log('DATA', JSON.stringify(res.data, null, 2));
      break;
    } catch (e) {
      console.log('AUTH FAIL STATUS', e.response?.status, 'DETAIL', JSON.stringify(e.response?.data));
    }
  }
})();
