import {handleAsNodeRequest} from "cloudflare:node";
import backend from "./index.jsx";
import database from "./config/database.js";
import modelRegistry from "./models/index.js";

// Reuse the Express app and Mongoose models already defined by the project.
const app = backend.app;
const {connectDB} = database;
const {buildIndexes} = modelRegistry;

app.listen(3000);

// Connect once per Worker isolate. If connection setup fails, allow a later
// request to retry rather than keeping a rejected promise cached.
let databaseReady;

async function ensureDatabase(uri) {
  if (!databaseReady) {
    databaseReady = (async () => {
      await connectDB(uri);
      await buildIndexes();
    })().catch((error) => {
      databaseReady = undefined;
      throw error;
    });
  }

  return databaseReady;
}

export default {
  async fetch(request, env) {
    try {
      await ensureDatabase(env.MONGODB_URI);
      return await handleAsNodeRequest(3000, request);
    } catch (error) {
      globalThis.console.error("Worker request failed:", error);
      return globalThis.Response.json(
        {error: "Service temporarily unavailable."},
        {status: 503},
      );
    }
  },
};
