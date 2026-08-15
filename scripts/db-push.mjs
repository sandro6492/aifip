/**
 * Schema push via the WASM schema engine + pg driver adapter.
 * Used because this environment cannot download Prisma's native engine binaries.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { SchemaEngine } from '@prisma/schema-engine-wasm';
import { PrismaPg } from '@prisma/adapter-pg';
import { bindMigrationAwareSqlAdapterFactory } from '@prisma/driver-adapter-utils';

const schemaPath = path.resolve('prisma/schema.prisma');
const schema = fs.readFileSync(schemaPath, 'utf8');

const adapter = bindMigrationAwareSqlAdapterFactory(
  new PrismaPg({ connectionString: process.env.DATABASE_URL }),
);

const engine = await SchemaEngine.new(
  { datamodels: [[schemaPath, schema]] },
  (log) => { if (process.env.VERBOSE) console.log('[engine]', log); },
  adapter,
);

const out = await engine.schemaPush({
  force: true,
  schema: { files: [{ path: schemaPath, content: schema }] },
  filters: { externalTables: [], externalEnums: [] },
});
console.log('executedSteps:', out.executedSteps, 'warnings:', out.warnings, 'unexecutable:', out.unexecutable);

process.exit(0);
