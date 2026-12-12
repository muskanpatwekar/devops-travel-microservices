const express = require('express');
const cors = require('cors');
const db = require('./db');
const auth = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ service: 'review-service', status: 'ok' }));

app.get('/destination/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const { rows } = await db.query(
    'SELECT * FROM reviews WHERE destination_id = $1 ORDER BY created_at DESC',
    [id]
  );
  const average = rows.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : null;
  res.json({ count: rows.length, average, reviews: rows });
});

app.post('/', auth, async (req, res) => {
  const { destination_id, rating, comment } = req.body || {};
  const stars = Number(rating);
  if (!destination_id || !Number.isInteger(stars) || stars < 1 || stars > 5)
    return res.status(400).json({ error: 'destination_id and a rating from 1 to 5 are required' });
  try {
    const { rows } = await db.query(
      `INSERT INTO reviews (destination_id, user_id, user_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [destination_id, req.user.id, req.user.name, stars, comment || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not save review' });
  }
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => console.log(`review-service on ${PORT}`));
