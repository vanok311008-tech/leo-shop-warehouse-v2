import { config } from 'dotenv';

config({ path: new URL('../.env', import.meta.url), quiet: true });

const { DATABASE_URL, DB_HOST, DB_PORT = '3306', DB_USER, DB_PASSWORD, DB_NAME } = process.env;

const url = DB_HOST
  ? `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${DB_NAME}`
  : DATABASE_URL;

export default {
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url,
  },
};
