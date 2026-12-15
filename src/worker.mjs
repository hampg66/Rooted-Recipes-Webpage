import {handleAsNodeRequest} from "cloudflare:node";
import {DurableObject} from "cloudflare:workers";
import mongoose from "mongoose";
import backend from "./index.jsx";
import database from "./config/database.js";
import modelRegistry from "./models/index.js";
import monitoring from "./monitoring.js";

const app = backend.app;
const {connectDB} = database;
const {buildIndexes} = modelRegistry;
const {log, errorFields} = monitoring;

app.listen(3000);

// all API requests go through one object
export class Api extends DurableObject {
  ready() {
    this.connecting ??= this.connect().catch((error) => {
      this.connecting = null;
      throw error;
    });
    return this.connecting;
  }

  async connect() {
    await mongoose.disconnect();
    await connectDB(this.env.MONGODB_URI);
    await buildIndexes();
  }

  async fetch(request) {
    await this.ready();
    return handleAsNodeRequest(3000, request);
  }
}

async function handle(request, env) {
  try {
    return await env.API.getByName("main").fetch(request);
  } catch (error) {
    log("error", "worker_request_failed", {
      request_id: request.headers.get("cf-ray"),
      path: new globalThis.URL(request.url).pathname,
      ...errorFields(error),
    });
    return globalThis.Response.json(
      {error: "Service temporarily unavailable."},
      {status: 503},
    );
  }
}

const CHECKS = [
  ["/api/health", 200],
  ["/api/recipes", 200],
  ["/api/account", 200],
  ["/api/recipes/000000000000000000000000", 404],
];

async function runChecks(env) {
  for (const [path, expected] of CHECKS) {
    const start = globalThis.performance.now();
    let status = 0;
    try {
      const res = await handle(
        new globalThis.Request(`https://synthetic.check${path}`),
        env,
      );
      status = res.status;
    } catch (error) {
      log("error", "synthetic_check_error", {path, ...errorFields(error)});
    }
    log(status === expected ? "info" : "error", "synthetic_check", {
      path,
      status,
      expected,
      ok: status === expected,
      duration_ms: Math.round(globalThis.performance.now() - start),
    });
  }
}

export default {
  fetch: handle,
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runChecks(env));
  },
};
