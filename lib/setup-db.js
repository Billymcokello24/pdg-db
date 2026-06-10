// Run this once to create the database tables.
// Usage: node lib/setup-db.js
//
// Make sure your .env.local has the Vercel Postgres connection strings.

const { sql } = require('@vercel/postgres');

async function setup() {
  console.log('Creating database tables...\n');

  await sql`
    CREATE TABLE IF NOT EXISTS merchants (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      mid         TEXT NOT NULL DEFAULT '',
      status      TEXT NOT NULL DEFAULT '',
      source      TEXT NOT NULL DEFAULT '',
      requested   INTEGER NOT NULL DEFAULT 0,
      deployed    INTEGER NOT NULL DEFAULT 0,
      notes       TEXT NOT NULL DEFAULT '',
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  console.log('✓ merchants table');

  await sql`
    CREATE INDEX IF NOT EXISTS idx_merchants_mid ON merchants(mid)
  `;
  console.log('✓ merchants mid index');

  await sql`
    CREATE INDEX IF NOT EXISTS idx_merchants_status ON merchants(status)
  `;
  console.log('✓ merchants status index');

  await sql`
    CREATE TABLE IF NOT EXISTS estate (
      key   TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0
    )
  `;
  console.log('✓ estate table');

  // Seed estate defaults if empty
  const { rowCount } = await sql`SELECT 1 FROM estate LIMIT 1`;
  if (rowCount === 0) {
    const keys = ['hq', 'distrib', 'testing', 'promenade', 'customer', 'faulty'];
    for (const key of keys) {
      await sql`INSERT INTO estate (key, count) VALUES (${key}, 0)`;
    }
    console.log('✓ estate defaults seeded');
  }

  console.log('\n✅ Database setup complete!');
  process.exit(0);
}

setup().catch(err => {
  console.error('Setup failed:', err);
  process.exit(1);
});
