const mongoose = require("mongoose");

// Uses ACID transactions on replica sets/Atlas and transparently falls back for local standalone MongoDB.
const withTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => { result = await work(session); });
    return result;
  } catch (error) {
    const unsupported = /Transaction numbers are only allowed|replica set|Transaction support/i.test(error.message || "");
    if (!unsupported || process.env.NODE_ENV === "production") throw error;
    return work(null);
  } finally { await session.endSession(); }
};
module.exports = { withTransaction };
