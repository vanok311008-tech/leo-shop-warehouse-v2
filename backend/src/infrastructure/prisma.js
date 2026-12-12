const { PrismaClient } = require('@prisma/client');
const { PrismaMariaDb } = require('@prisma/adapter-mariadb');

const REQUIRED_ENV = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];

let dbConfig;
let client;

function getDbConfig() {
  if (!dbConfig) {
    const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
    if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);

    dbConfig = {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };
  }
  return dbConfig;
}

function getPrisma() {
  if (!client) {
    // MySQL 8.4 authenticates with caching_sha2_password, which needs the server public key without TLS
    const adapter = new PrismaMariaDb({ ...getDbConfig(), connectionLimit: 10, allowPublicKeyRetrieval: true });
    client = new PrismaClient({ adapter });
  }
  return client;
}

async function disconnect() {
  const current = client;
  client = undefined;
  if (current) await current.$disconnect().catch(() => {});
}

async function reconnect(nextConfig) {
  await disconnect();
  dbConfig = nextConfig;
}

module.exports = { getDbConfig, getPrisma, disconnect, reconnect };
