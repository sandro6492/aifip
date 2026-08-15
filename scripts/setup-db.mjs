/**
 * One-shot local database bootstrap.
 *
 * Starts nothing itself — it only creates the `aifip` database if it is missing,
 * so `npm run db:push` has something to connect to.
 */
import 'dotenv/config';
import { Client } from 'pg';

const url = new URL(process.env.DATABASE_URL);
const dbName = url.pathname.slice(1).split('?')[0];

const admin = new Client({
  host: url.hostname,
  port: Number(url.port || 5432),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: 'postgres',
});

await admin.connect();
const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (existing.rowCount === 0) {
  await admin.query(`CREATE DATABASE "${dbName}"`);
  console.log(`Created database "${dbName}"`);
} else {
  console.log(`Database "${dbName}" already exists`);
}
await admin.end();
