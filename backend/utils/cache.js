const { createClient } = require("redis");

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";
let redisClient = null;
let isReady = false;

// Do not connect during unit tests to avoid hanging connections
if (process.env.NODE_ENV !== "test") {
  let hasLoggedFailure = false;

  redisClient = createClient({
    url: REDIS_URL,
    socket: {
      reconnectStrategy: (retries) => {
        // Stop reconnecting after 2 failed attempts to prevent logs flooding
        if (retries > 1) {
          if (!hasLoggedFailure) {
            console.log(`\x1b[31m[Redis] Offline: cache disabled (falling back to MongoDB)\x1b[0m`);
            hasLoggedFailure = true;
          }
          return false; // stops reconnection attempts
        }
        return 1000; // retry after 1s
      }
    }
  });

  redisClient.on("error", (err) => {
    // Only log connection error once cleanly
    if (!hasLoggedFailure) {
      console.log(`\x1b[31m[Redis] Offline: cache disabled (falling back to MongoDB)\x1b[0m`);
      hasLoggedFailure = true;
    }
    isReady = false;
  });

  redisClient.on("ready", () => {
    console.log(`\x1b[32m[Redis] Connected and ready at ${REDIS_URL}\x1b[0m`);
    isReady = true;
    hasLoggedFailure = false;
  });

  redisClient.connect().catch((err) => {
    if (!hasLoggedFailure) {
      console.log(`\x1b[31m[Redis] Connection failed. Cache disabled.\x1b[0m`);
      hasLoggedFailure = true;
    }
    isReady = false;
  });
}

const getCache = async (key) => {
  if (!isReady || !redisClient) return null;
  try {
    const data = await redisClient.get(key);
    if (data) {
      console.log(`\x1b[32m[CACHE HIT]\x1b[0m ${key}`);
      return JSON.parse(data);
    }
    console.log(`\x1b[33m[CACHE MISS]\x1b[0m ${key}`);
    return null;
  } catch (err) {
    console.error(`Error getting cache for key ${key}:`, err.message);
    return null;
  }
};

const setCache = async (key, value, ttlSeconds = 300) => {
  if (!isReady || !redisClient) return;
  try {
    await redisClient.set(key, JSON.stringify(value), {
      EX: ttlSeconds,
    });
    console.log(`\x1b[36m[CACHE SET]\x1b[0m ${key} (TTL: ${ttlSeconds}s)`);
  } catch (err) {
    console.error(`Error setting cache for key ${key}:`, err.message);
  }
};

const delCache = async (key) => {
  if (!isReady || !redisClient) return;
  try {
    await redisClient.del(key);
    console.log(`\x1b[31m[CACHE DEL]\x1b[0m ${key}`);
  } catch (err) {
    console.error(`Error deleting cache for key ${key}:`, err.message);
  }
};

const delCacheByPrefix = async (prefix) => {
  if (!isReady || !redisClient) return;
  try {
    let cursor = 0;
    do {
      const reply = await redisClient.scan(cursor, {
        MATCH: `${prefix}*`,
        COUNT: 100,
      });
      cursor = reply.cursor;
      const keys = reply.keys;
      if (keys && keys.length > 0) {
        await redisClient.del(keys);
      }
    } while (cursor !== 0);
  } catch (err) {
    console.error(`Error clearing cache prefix ${prefix}:`, err.message);
  }
};

module.exports = {
  getCache,
  setCache,
  delCache,
  delCacheByPrefix,
  isReady: () => isReady,
};
