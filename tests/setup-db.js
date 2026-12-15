// Starts a temporary in-memory MongoDB for the API tests
const mongoose = require("mongoose");
const {MongoMemoryServer} = require("mongodb-memory-server-core");
const {connectDB} = require("../src/config/database");
const {buildIndexes} = require("../src/models");

let server;

async function startDatabase() {
  server = await MongoMemoryServer.create();
  await connectDB(server.getUri());
  await buildIndexes();
}

async function clearDatabase() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function stopDatabase() {
  await mongoose.disconnect();
  await server?.stop();
}

module.exports = {startDatabase, clearDatabase, stopDatabase};
