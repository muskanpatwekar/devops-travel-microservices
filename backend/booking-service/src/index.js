const express = require('express');
const cors = require('cors');
const db = require('./db');
const auth = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

// Booking-service asks destination-service for the price (service-to-service call).
const DESTINATION_URL = process.env.DESTINATION_SERVICE_URL || 'http://localhost:3002';

app.get('/health', (req, res) => res.json({ service: 'booking-service', status: 'ok' }));

app.post('/', auth, async (req, res) => {
  const { destination_id, start_date, end_date, travelers } = req.body || {};
  const start = new Date(start_date);
  const end = new Date(end_date);
  const count = Number(travelers);
  if (!destination_id || isNaN(start) || isNaN(end) || !Number.isInteger(count) || count < 1)
    return res.status(400).json({ error: 'destination_id, start_date, end_date and travelers are required' });
  if (end <= start) return res.status(400).json({ error: 'End date must be after start date' });

  let destination;
  try {
    const r = await fetch(`${DESTINATION_URL}/${destination_id}`);
    if (r.status === 404) return res.status(404).json({ error: 'Destination not found' });
    if (!r.ok) throw new Error(`destination-service returned ${r.status}`);
    destination = await r.json();
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'Destination service is unavailable' });
  }

  const days = Math.round((end - start) / 86400000);
  const total = days * count * Number(destination.price_per_day);

  try {
    const { rows } = await db.query(
      `INSERT INTO bookings (user_id, destination_id, destination_name, start_date, end_date, travelers, total_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [req.user.id, destination.id, destination.name, start_date, end_date, count, total]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not create booking' });
  }
});

app.get('/my', auth, async (req, res) => {
  const { rows } = await db.query(
    'SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user.id]
  );
  res.json(rows);
});

app.patch('/:id/cancel', auth, async (req, res) => {
  const { rows } = await db.query(
    `UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.params.id, req.user.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Booking not found' });
  res.json(rows[0]);
});

const PORT = process.env.PORT || 3003;
app.listen(PORT, () => console.log(`booking-service on ${PORT}`));
