const { Pool } = require('pg');

// Each service only sees its own schema through search_path.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/travel?options=-c%20search_path=destinations',
  options: '-c search_path=destinations',
});

module.exports = pool;
