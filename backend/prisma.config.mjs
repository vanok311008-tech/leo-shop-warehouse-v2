import { config } from 'dotenv';

config({ path: new URL('../.env', import.meta.url), quiet: true });

const { DATABASE_URL, DB_HOST, DB_PORT = '3306', DB_USER, DB_PASSWORD, DB_NAME } = process.env;

const urlFor = (database) =>
  `mysql://${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${database}`;

export default {
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: DB_HOST ? urlFor(DB_NAME) : DATABASE_URL,
    // migrate dev needs a throwaway database, the leo user may create it thanks to docker/db-init.sql
    ...(DB_HOST && { shadowDatabaseUrl: urlFor(`${DB_NAME}_shadow`) }),
  },
};
