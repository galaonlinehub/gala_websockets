import { RedisKeys } from "./redis-keys.js";
import { RedisTTLs } from "./redis-ttls.js";
import { RedisOperations } from "./redis-operations.js";

export const redisConfig = {
  connection: {
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT || "6379", 10),
    username: process.env.REDIS_USER,
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || "0", 10),
  },
  options: {
    maxRetries: parseInt(process.env.REDIS_MAX_RETRIES || "10", 10),
    retryDelay: parseInt(process.env.REDIS_RETRY_DELAY || "1000", 10),
    connectTimeout: parseInt(process.env.REDIS_CONNECT_TIMEOUT || "10000", 10),
    lazyConnect: true,
  },
  keys: RedisKeys,
  ttl: RedisTTLs,
  operations: RedisOperations,
  // Laravel prefixes broadcast channels with its Redis prefix
  // (REDIS_PREFIX, default "<app_name>_database_"). Production keeps the
  // default; the staging instance sets REDIS_CHANNEL_PREFIX to the staging
  // API's prefix (galastaging_database_) so the two never hear each
  // other's payment events, even on a shared Redis server.
  channels: [
    `${process.env.REDIS_CHANNEL_PREFIX || "galaeducation_database_"}payments`,
    `${process.env.REDIS_CHANNEL_PREFIX || "galaeducation_database_"}donations`,
    // Chat membership changes (class group chats gaining/losing students).
    `${process.env.REDIS_CHANNEL_PREFIX || "galaeducation_database_"}chats`,
  ],
};

export const deleteRedisKey = async (client, key) => {
  return await client.del(key);
};

export const keyExists = async (client, key) => {
  return await client.exists(key);
};

export const getKeyTTL = async (client, key) => {
  return await client.ttl(key);
};
