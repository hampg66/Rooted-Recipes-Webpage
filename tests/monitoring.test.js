import {createRequire} from "node:module";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const require = createRequire(import.meta.url);
const request = require("supertest");
const mongoose = require("mongoose");
const {app} = require("../src/index.jsx");
const {log} = require("../src/monitoring");
const Recipe = require("../src/models/recipes");
const {startDatabase, clearDatabase, stopDatabase} = require("./setup-db");

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

let lines;
beforeEach(() => {
  lines = [];
  const capture = (text) => {
    if (String(text).startsWith("{")) lines.push(JSON.parse(text));
  };
  for (const level of ["log", "warn", "error"]) {
    vi.spyOn(console, level).mockImplementation(capture);
  }
});
afterEach(() => vi.restoreAllMocks());

const events = (name) => lines.filter((l) => l.event === name);

describe("log", () => {
  it("writes one JSON line with time, level and event", () => {
    log("warn", "something_odd", {detail: 1});
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      level: "warn",
      event: "something_odd",
      detail: 1,
    });
    expect(new Date(lines[0].time).toString()).not.toBe("Invalid Date");
  });
});

describe("GET /api/health", () => {
  it("reports ok when the database answers", async () => {
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body).toMatchObject({status: "ok", database: "up"});
    expect(res.body.database_ms).toBeTypeOf("number");
  });

  it("returns 503 and logs it when the database doesn't answer", async () => {
    vi.spyOn(mongoose.connection.db, "admin").mockReturnValue({
      ping: () => Promise.reject(new Error("connection lost")),
    });
    const res = await request(app).get("/api/health").expect(503);
    expect(res.body).toEqual({status: "error", database: "down"});
    expect(events("health_check_failed")[0]).toMatchObject({
      level: "error",
      error: "connection lost",
    });
  });
});

describe("request logging", () => {
  it("logs one line per request with the route, status and timing", async () => {
    const res = await request(app)
      .get("/api/recipes/000000000000000000000000?secret=1")
      .expect(404);

    const [line] = events("request");
    expect(line).toMatchObject({
      level: "warn",
      method: "GET",
      path: "/api/recipes/000000000000000000000000",
      route: "/api/recipes/:id",
      status: 404,
      role: "Guest",
    });
    expect(line.duration_ms).toBeTypeOf("number");
    // the id in the response header matches the log line
    expect(res.headers["x-request-id"]).toBe(line.request_id);
  });

  it("reuses Cloudflare's Ray ID as the request id", async () => {
    await request(app).get("/api/account").set("CF-Ray", "abc123-LHR");
    expect(events("request")[0].request_id).toBe("abc123-LHR");
  });

  it("logs the request even when the body isn't valid JSON", async () => {
    await request(app)
      .post("/api/login")
      .set("Content-Type", "application/json")
      .send("{oops")
      .expect(400);
    expect(events("request")[0]).toMatchObject({status: 400});
  });
});

describe("account events", () => {
  const account = {
    username: "sam",
    email: "sam@example.com",
    password: "pw123456",
  };

  it("logs sign-up, login, logout and failed logins without credentials", async () => {
    const agent = request.agent(app);
    await agent.post("/api/users").send(account).expect(201);
    await agent
      .post("/api/login")
      .send({identifier: "sam", password: "Bad-Guess-42"})
      .expect(401);
    await agent
      .post("/api/login")
      .send({identifier: "nobody", password: "pw123456"})
      .expect(401);
    await agent
      .post("/api/login")
      .send({identifier: "sam", password: "pw123456"})
      .expect(200);
    await agent.post("/api/logout").expect(204);

    expect(events("signup")).toHaveLength(1);
    expect(events("login_failed").map((l) => l.reason)).toEqual([
      "wrong_password",
      "unknown_account",
    ]);
    expect(events("login")).toHaveLength(1);
    expect(events("logout")).toHaveLength(1);

    // no username, email or password in the logs
    const everything = JSON.stringify(lines);
    for (const secret of [
      "sam",
      "sam@example.com",
      "pw123456",
      "Bad-Guess-42",
      "nobody",
    ]) {
      expect(everything).not.toContain(secret);
    }
  });

  it("logs a duplicate sign-up", async () => {
    await request(app).post("/api/users").send(account).expect(201);
    await request(app).post("/api/users").send(account).expect(409);
    expect(events("signup_duplicate")).toHaveLength(1);
  });
});

describe("unexpected errors", () => {
  it("logs the error with its request id and hides it from the client", async () => {
    vi.spyOn(Recipe, "find").mockImplementation(() => {
      throw new Error("database exploded");
    });
    const res = await request(app).get("/api/recipes").expect(500);
    expect(res.body.error).not.toContain("exploded");

    const [error] = events("unhandled_error");
    expect(error).toMatchObject({
      level: "error",
      path: "/api/recipes",
      error: "database exploded",
    });
    expect(error.request_id).toBe(events("request")[0].request_id);
    expect(events("request")[0]).toMatchObject({level: "error", status: 500});
  });
});
