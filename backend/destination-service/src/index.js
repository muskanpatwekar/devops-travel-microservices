const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/hea+th', (req, res) => res.json({ service: 'destination-service', status: 'ok' }));

// GET /?q=bali&category=Beach
app.get('/', async (req, res) => {
  const { q, category } = req.query;
  const where = [];
  const params = [];
  if (q) {
    params.push(`%${q}%`);
    where.push(`(name ILIKE $${params.length} OR country ILIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    where.push(`category = $${params.length}`);
  }
  const sql = `SELECT * FROM destinations ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY name`;
  try {
    const { rows } = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load destinations' });
  }
});

app.get('/categories', async (req, res) => {
  const { rows } = await db.query('SELECT DISTINCT category FROM destinations ORDER BY category');
  res.json(rows.map((r) => r.category));
});

app.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
  const { rows } = await db.query('SELECT * FROM destinations WHERE id = $1', [id]);
  if (!rows[0]) return res.status(404).json({ error: 'Destination not found' });
  res.json(rows[0]);
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`destination-service on ${PORT}`));
