// Runs on Cloudflare's local runtime with a temporary database
import {mkdirSync} from "node:fs";
import {afterAll, beforeAll, describe, expect, it} from "vitest";
import {MongoMemoryServer} from "mongodb-memory-server-core";
import {createTestHarness} from "wrangler";

let database;
let worker;

beforeAll(async () => {
  mkdirSync("dist", {recursive: true});
  database = await MongoMemoryServer.create();
  const uri = database.getUri("worker_test");
  worker = createTestHarness({
    workers: [{configPath: "./wrangler.jsonc", secrets: {MONGODB_URI: uri}}],
  });
  await worker.listen();
  const env = await worker.getWorker().getEnv();
  if (env.MONGODB_URI !== uri) throw new Error("Not using the test database");
});

afterAll(async () => {
  await worker?.close();
  await database?.stop();
});

async function burst(paths) {
  const responses = await Promise.all(paths.map((path) => worker.fetch(path)));
  await Promise.all(responses.map((res) => res.text()));
  return responses.map((res) => res.status);
}

describe("Worker", () => {
  it("answers one request at a time", async () => {
    expect((await worker.fetch("/api/recipes")).status).toBe(200);
    expect((await worker.fetch("/api/account")).status).toBe(200);
  });

  it("answers requests that overlap", async () => {
    const paths = Array(4).fill(["/api/account", "/api/recipes"]).flat();
    const statuses = [];
    for (let i = 0; i < 5; i++) statuses.push(...(await burst(paths)));
    expect(statuses).toEqual(Array(40).fill(200));
  });

  it("passes the scheduled checks", async () => {
    worker.clearLogs();
    await worker.getWorker().scheduled({cron: "0 */2 * * *"});
    const checks = () =>
      worker
        .getLogs()
        .filter(({message}) => message.includes('"synthetic_check"'))
        .map(({message}) => JSON.parse(message).ok);
    await expect.poll(checks).toEqual([true, true, true, true]);
  });
});
