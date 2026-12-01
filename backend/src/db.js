const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
if (!url) { console.error('Falta DATABASE_URL en las variables de entorno'); process.exit(1) }

const pool = new Pool({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }
});

// Las tablas llevan el prefijo gb_ para poder usar la misma base de Neon que la app de gastos sin mezclar nada.
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gb_users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      pass_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS gb_docs (
      user_id INTEGER NOT NULL REFERENCES gb_users(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, id)
    );
  `);
}

module.exports = { pool, init };
