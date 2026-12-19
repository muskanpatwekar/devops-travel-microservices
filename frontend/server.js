const express = require('express');
const path = require('path');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();

// Backend service URLs. Override with env vars when deployed.
const routes = {
  '/api/auth': process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
  '/api/destinations': process.env.DESTINATION_SERVICE_URL || 'http://localhost:3002',
  '/api/bookings': process.env.BOOKING_SERVICE_URL || 'http://localhost:3003',
  '/api/reviews': process.env.REVIEW_SERVICE_URL || 'http://localhost:3004',
  '/api/wishlist': process.env.WISHLIST_SERVICE_URL || 'http://localhost:3005',
  '/api/assistant': process.env.ASSISTANT_SERVICE_URL || 'http://localhost:3006',
};

// Do not add express.json() before these proxies, or request bodies will be consumed.
for (const [prefix, target] of Object.entries(routes)) {
  app.use(
    createProxyMiddleware(prefix, {
      target,
      changeOrigin: true,
      pathRewrite: { [`^${prefix}`]: '' },
      onError: (err, req, res) => res.status(502).json({ error: 'Service unavailable' }),
    })
  );
}

app.get('/health', (req, res) => res.json({ service: 'frontend', status: 'ok' }));
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`frontend on http://localhost:${PORT}`));
