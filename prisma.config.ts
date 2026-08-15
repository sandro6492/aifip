import 'dotenv/config';
import { defineConfig } from 'prisma/config';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Prisma 7 configuration.
 *
 * This project uses the driver-adapter (engine-free) setup: the pg adapter handles
 * the connection for both the CLI and the runtime client.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  experimental: { adapter: true },
  datasource: { url: process.env.DATABASE_URL! },
  adapter: async () => new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
} as Parameters<typeof defineConfig>[0]);
