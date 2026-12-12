import { config } from 'dotenv';

config({ path: new URL('../.env', import.meta.url), quiet: true });

export default {
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
};
