-- One database, five schemas (one per backend service).
-- No foreign keys across schemas: services reference each other by id only.

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS destinations;
CREATE SCHEMA IF NOT EXISTS bookings;
CREATE SCHEMA IF NOT EXISTS reviews;
CREATE SCHEMA IF NOT EXISTS wishlist;

CREATE TABLE IF NOT EXISTS auth.users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS destinations.destinations (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  price_per_day NUMERIC(10,2) NOT NULL,
  emoji TEXT DEFAULT '🌍'
);

CREATE TABLE IF NOT EXISTS bookings.bookings (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  destination_id INT NOT NULL,
  destination_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  travelers INT NOT NULL CHECK (travelers > 0),
  total_price NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews.reviews (
  id SERIAL PRIMARY KEY,
  destination_id INT NOT NULL,
  user_id INT NOT NULL,
  user_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wishlist.wishlist (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  destination_id INT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, destination_id)
);

INSERT INTO destinations.destinations (name, country, category, description, price_per_day, emoji)
SELECT * FROM (VALUES
  ('Bali', 'Indonesia', 'Beach', 'Rice terraces, temples and surf beaches. Stay in Ubud for culture or Canggu for the waves.', 120.00, '🏝️'),
  ('Paris', 'France', 'City', 'Museums, cafes and river walks. Best explored on foot, one neighbourhood a day.', 220.00, '🗼'),
  ('Tokyo', 'Japan', 'City', 'Neon districts next to quiet shrines. Easy to get around by train and great food at every price.', 190.00, '🏙️'),
  ('Santorini', 'Greece', 'Beach', 'White villages on a volcanic cliff, with sunsets over the caldera.', 250.00, '🌅'),
  ('Machu Picchu', 'Peru', 'Adventure', 'Inca citadel high in the Andes. Hike the Inca Trail or take the train from Cusco.', 140.00, '⛰️'),
  ('Cape Town', 'South Africa', 'Adventure', 'Table Mountain, penguins and wine country, all within a short drive.', 110.00, '🦁'),
  ('Banff', 'Canada', 'Nature', 'Turquoise lakes and glacier-fed rivers in the Canadian Rockies.', 170.00, '🏔️'),
  ('Kyoto', 'Japan', 'Culture', 'Thousands of temples, tea houses and old wooden streets.', 160.00, '⛩️')
) AS v(name, country, category, description, price_per_day, emoji)
WHERE NOT EXISTS (SELECT 1 FROM destinations.destinations);
