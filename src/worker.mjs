import {handleAsNodeRequest} from "cloudflare:node";
import mongoose from "mongoose";
import backend from "./index.jsx";
import database from "./config/database.js";
import modelRegistry from "./models/index.js";

const app = backend.app;
const {connectDB} = database;
const {buildIndexes} = modelRegistry;

app.listen(3000);

let indexesBuilt = false;

export default {
  async fetch(request, env) {
    try {
      // Sockets can't be shared between requests on Workers,
      // so open a fresh connection for every request and close it afterwards.
      await connectDB(env.MONGODB_URI);
      if (!indexesBuilt) {
        await buildIndexes();
        indexesBuilt = true;
      }
      return await handleAsNodeRequest(3000, request);
    } catch (error) {
      globalThis.console.error("Worker request failed:", error);
      return globalThis.Response.json(
        {error: "Service temporarily unavailable."},
        {status: 503},
      );
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  },
};
