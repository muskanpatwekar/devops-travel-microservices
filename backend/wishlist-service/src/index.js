const express = require('express');
const cors = require('cors');
const db = require('./db');
const auth = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ service: 'wishlist-service', status: 'ok' }));

// Returns destination ids only; the frontend joins them with destination data.
app.get('/', auth, async (req, res) => {
  const { rows } = await db.query(
    'SELECT destination_id FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user.id]
  );
  res.json(rows.map((r) => r.destination_id));
});

app.post('/:destinationId', auth, async (req, res) => {
  const id = Number(req.params.destinationId);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid destination id' });
  await db.query(
    'INSERT INTO wishlist (user_id, destination_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [req.user.id, id]
  );
  res.status(201).json({ destination_id: id });
});

app.delete('/:destinationId', auth, async (req, res) => {
  await db.query('DELETE FROM wishlist WHERE user_id = $1 AND destination_id = $2', [
    req.user.id,
    req.params.destinationId,
  ]);
  res.status(204).end();
});

const PORT = process.env.PORT || 3005;
app.listen(PORT, () => console.log(`wishlist-service on ${PORT}`));
