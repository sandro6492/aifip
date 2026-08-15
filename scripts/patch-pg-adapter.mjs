/**
 * @prisma/adapter-pg does not map PostgreSQL's internal "char" type (oid 18),
 * which pg_catalog introspection queries return. Without it, schema pushes fail with
 * "Column type 'char' could not be deserialized from the database."
 * This patch maps oid 18 to Text. Runs automatically on postinstall.
 */
import fs from 'node:fs';

const files = [
  'node_modules/@prisma/adapter-pg/dist/index.js',
  'node_modules/@prisma/adapter-pg/dist/index.mjs',
];

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  let src = fs.readFileSync(file, 'utf8');
  if (src.includes('/* patched-char-oid */')) continue;
  const needle = /case (\w+)\.BPCHAR:/;
  const m = src.match(needle);
  if (!m) { console.warn(`[patch-pg-adapter] pattern not found in ${file}`); continue; }
  src = src.replace(needle, `case 18: /* patched-char-oid */\n    case ${m[1]}.BPCHAR:`);
  fs.writeFileSync(file, src);
  console.log(`[patch-pg-adapter] patched ${file}`);
}
