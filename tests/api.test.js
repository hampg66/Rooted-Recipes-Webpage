import {createRequire} from "node:module";
import {afterAll, afterEach, beforeAll, describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const request = require("supertest");
const {app, SESSION_COOKIE} = require("../src/index.jsx");
const {startDatabase, clearDatabase, stopDatabase} = require("./setup-db");
const UserModel = require("../src/models/users");
const Session = require("../src/models/session");
const Comment = require("../src/models/comment");
const Like = require("../src/models/like");

const PICTURE =
  "https://res.cloudinary.com/ydpwb2qg/image/upload/v1/rooted/pasta.jpg";

beforeAll(startDatabase);
afterEach(clearDatabase);
afterAll(stopDatabase);

// signs up and logs in
async function loggedInAs(username = "sam") {
  const agent = request.agent(app);
  await agent
    .post("/api/users")
    .send({username, email: `${username}@example.com`, password: "pw123456"})
    .expect(201);
  await agent
    .post("/api/login")
    .send({identifier: username, password: "pw123456"})
    .expect(200);
  return agent;
}

function recipe(overrides = {}) {
  return {
    title: "Tomato pasta",
    description: "Quick dinner",
    privacy: "public",
    prep_time_minutes: 5,
    cook_time_minutes: 15,
    servings: 2,
    ingredients: [{name: "Pasta", quantity: "200", unit: "g"}],
    steps: [{instruction: "Boil the pasta."}],
    ...overrides,
  };
}

describe("accounts", () => {
  it("treats a visitor with no cookie as a guest", async () => {
    const res = await request(app).get("/api/account").expect(200);
    expect(res.body).toEqual({role: "Guest"});
  });

  it.each([
    ["no body", undefined],
    ["a blank username", {username: " ", email: "a@b.com", password: "x"}],
    ["no password", {username: "sam", email: "a@b.com"}],
    ["a non-string email", {username: "sam", email: 5, password: "x"}],
  ])("rejects sign-up with %s (400)", async (_label, body) => {
    await request(app).post("/api/users").send(body).expect(400);
  });

  it("creates an account without returning the password", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({username: " sam ", email: "Sam@Example.COM", password: "secret"})
      .expect(201);

    expect(res.body).toMatchObject({
      username: "sam",
      email: "sam@example.com",
      role: "User",
    });
    expect(JSON.stringify(res.body)).not.toContain("secret");
  });

  it("stores a salted hash, not the password", async () => {
    await request(app)
      .post("/api/users")
      .send({username: "sam", email: "sam@example.com", password: "secret"})
      .expect(201);

    const doc = await UserModel.findOne({username: "sam"}).select(
      "+password_hash",
    );
    expect(doc.password_hash).not.toContain("secret");
    expect(doc.password_hash).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it("rejects a duplicate username or email (409)", async () => {
    const user = {username: "sam", email: "sam@example.com", password: "pw"};
    await request(app).post("/api/users").send(user).expect(201);

    await request(app)
      .post("/api/users")
      .send({...user, email: "other@example.com"})
      .expect(409);
    await request(app)
      .post("/api/users")
      .send({...user, username: "sam2", email: "SAM@example.com"})
      .expect(409);
  });

  it("gives the same 401 for a wrong password and an unknown account", async () => {
    await loggedInAs("sam");

    const wrong = await request(app)
      .post("/api/login")
      .send({identifier: "sam", password: "wrong"})
      .expect(401);
    const unknown = await request(app)
      .post("/api/login")
      .send({identifier: "nobody", password: "wrong"})
      .expect(401);

    expect(wrong.body).toEqual({error: "Invalid credentials."});
    expect(unknown.body).toEqual(wrong.body);
  });

  it("rejects a login with missing details (400)", async () => {
    await request(app).post("/api/login").send({identifier: "sam"}).expect(400);
  });

  it("logs in by username or email and sets an HttpOnly cookie", async () => {
    await loggedInAs("sam");

    const res = await request(app)
      .post("/api/login")
      .send({identifier: "SAM@example.com", password: "pw123456"})
      .expect(200);

    const cookie = res.headers["set-cookie"][0];
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE}=`));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(res.body.username).toBe("sam");
  });

  it("keeps the user logged in across requests", async () => {
    const agent = await loggedInAs("sam");
    const res = await agent.get("/api/account").expect(200);
    expect(res.body).toMatchObject({username: "sam", role: "User"});
  });

  it("stores only a hash of the session token", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({username: "sam", email: "sam@example.com", password: "pw"})
      .then(() =>
        request(app)
          .post("/api/login")
          .send({identifier: "sam", password: "pw"}),
      );
    const token = res.headers["set-cookie"][0].split(";")[0].split("=")[1];

    const session = await Session.findOne();
    expect(session.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(session.token_hash).not.toBe(token);
  });

  it("logs out, deleting the session on the server", async () => {
    const agent = await loggedInAs("sam");
    await agent.post("/api/logout").expect(204);

    expect(await Session.countDocuments()).toBe(0);
    const res = await agent.get("/api/account");
    expect(res.body).toEqual({role: "Guest"});
  });

  it("lets a visitor who is already logged out log out again", async () => {
    await request(app).post("/api/logout").expect(204);
  });

  it("treats an expired session as a guest and removes it", async () => {
    const agent = await loggedInAs("sam");
    await Session.updateMany({}, {expires_at: new Date(Date.now() - 1000)});

    const res = await agent.get("/api/account");
    expect(res.body).toEqual({role: "Guest"});
    expect(await Session.countDocuments()).toBe(0);
  });

  it("ignores a cookie that doesn't match any session", async () => {
    const res = await request(app)
      .get("/api/account")
      .set("Cookie", `${SESSION_COOKIE}=made-up-token`);
    expect(res.body).toEqual({role: "Guest"});
  });
});

describe("recipes", () => {
  it("makes guests log in before adding a recipe (401)", async () => {
    await request(app).post("/api/recipes").send(recipe()).expect(401);
  });

  it.each([
    ["no title", {title: ""}],
    ["no privacy setting", {privacy: undefined}],
    ["an unknown privacy setting", {privacy: "friends"}],
    ["a picture from another site", {thumbnail_url: "https://evil.test/x.jpg"}],
    ["a negative cooking time", {cook_time_minutes: -5}],
  ])("rejects a recipe with %s (400)", async (_label, change) => {
    const agent = await loggedInAs();
    await agent.post("/api/recipes").send(recipe(change)).expect(400);
  });

  it("saves a recipe and shows it to everyone if it's public", async () => {
    const agent = await loggedInAs();
    const created = await agent
      .post("/api/recipes")
      .send(recipe({thumbnail_url: PICTURE}))
      .expect(201);

    expect(created.body).toMatchObject({
      title: "Tomato pasta",
      is_owner: true,
      thumbnail_url: PICTURE,
      cook_time_minutes: 15,
    });

    const list = await request(app).get("/api/recipes").expect(200);
    expect(list.body.map((r) => r.title)).toEqual(["Tomato pasta"]);

    const one = await request(app)
      .get(`/api/recipes/${created.body.id}`)
      .expect(200);
    expect(one.body.is_owner).toBe(false);
    expect(one.body.steps).toEqual([{instruction: "Boil the pasta."}]);
  });

  it("hides a private recipe from everyone but its owner", async () => {
    const owner = await loggedInAs("owner");
    const other = await loggedInAs("other");
    const {body} = await owner
      .post("/api/recipes")
      .send(recipe({privacy: "private"}))
      .expect(201);

    await request(app).get(`/api/recipes/${body.id}`).expect(404);
    await other.get(`/api/recipes/${body.id}`).expect(404);
    expect((await request(app).get("/api/recipes")).body).toEqual([]);
    expect((await other.get("/api/recipes")).body).toEqual([]);

    await owner.get(`/api/recipes/${body.id}`).expect(200);
    expect((await owner.get("/api/recipes")).body).toHaveLength(1);
  });

  it("returns 404 for an id that isn't valid", async () => {
    await request(app).get("/api/recipes/not-an-id").expect(404);
  });

  it("only lets the owner edit a recipe", async () => {
    const owner = await loggedInAs("owner");
    const other = await loggedInAs("other");
    const {body} = await owner.post("/api/recipes").send(recipe()).expect(201);

    await other
      .put(`/api/recipes/${body.id}`)
      .send(recipe({title: "Hijacked"}))
      .expect(404);

    const edited = await owner
      .put(`/api/recipes/${body.id}`)
      .send(recipe({title: "Better pasta", privacy: "private"}))
      .expect(200);
    expect(edited.body).toMatchObject({
      title: "Better pasta",
      privacy: "private",
    });
  });

  it("only lets the owner delete a recipe, and removes its comments and likes", async () => {
    const owner = await loggedInAs("owner");
    const other = await loggedInAs("other");
    const {body} = await owner.post("/api/recipes").send(recipe()).expect(201);
    await other
      .post(`/api/recipes/${body.id}/comments`)
      .send({content: "Lovely"})
      .expect(201);
    await other.put(`/api/recipes/${body.id}/like`).expect(204);

    await other.delete(`/api/recipes/${body.id}`).expect(404);
    await owner.delete(`/api/recipes/${body.id}`).expect(204);

    await request(app).get(`/api/recipes/${body.id}`).expect(404);
    expect(await Comment.countDocuments()).toBe(0);
    expect(await Like.countDocuments()).toBe(0);
  });
});

describe("likes and favourites", () => {
  it("makes guests log in first (401)", async () => {
    await request(app).get("/api/saved").expect(401);
  });

  it("saves, lists and removes likes and favourites", async () => {
    const agent = await loggedInAs();
    const {body} = await agent.post("/api/recipes").send(recipe()).expect(201);

    await agent.put(`/api/recipes/${body.id}/like`).expect(204);
    // liking twice is harmless
    await agent.put(`/api/recipes/${body.id}/like`).expect(204);
    await agent.put(`/api/recipes/${body.id}/favourite`).expect(204);

    let saved = await agent.get("/api/saved").expect(200);
    expect(saved.body).toEqual({likes: [body.id], favourites: [body.id]});

    await agent.delete(`/api/recipes/${body.id}/like`).expect(204);
    saved = await agent.get("/api/saved");
    expect(saved.body).toEqual({likes: [], favourites: [body.id]});
  });

  it("won't like someone else's private recipe", async () => {
    const owner = await loggedInAs("owner");
    const other = await loggedInAs("other");
    const {body} = await owner
      .post("/api/recipes")
      .send(recipe({privacy: "private"}))
      .expect(201);

    await other.put(`/api/recipes/${body.id}/like`).expect(404);
  });
});

describe("comments", () => {
  async function recipeWithAgent() {
    const agent = await loggedInAs("owner");
    const {body} = await agent.post("/api/recipes").send(recipe()).expect(201);
    return {agent, recipeId: body.id};
  }

  it("lets guests read comments but not post them", async () => {
    const {recipeId} = await recipeWithAgent();
    await request(app).get(`/api/recipes/${recipeId}/comments`).expect(200);
    await request(app)
      .post(`/api/recipes/${recipeId}/comments`)
      .send({content: "Hi"})
      .expect(401);
  });

  it.each([
    ["an empty comment", ""],
    ["a comment of only spaces", "   "],
    ["a comment over 1000 characters", "a".repeat(1001)],
  ])("rejects %s (400)", async (_label, content) => {
    const {agent, recipeId} = await recipeWithAgent();
    await agent
      .post(`/api/recipes/${recipeId}/comments`)
      .send({content})
      .expect(400);
  });

  it("adds, edits and deletes a comment, showing the author", async () => {
    const {agent, recipeId} = await recipeWithAgent();
    const created = await agent
      .post(`/api/recipes/${recipeId}/comments`)
      .send({content: "Tasty"})
      .expect(201);
    expect(created.body).toMatchObject({
      username: "owner",
      content: "Tasty",
      is_owner: true,
      edited: false,
    });

    await agent
      .put(`/api/comments/${created.body.id}`)
      .send({content: "Very tasty"})
      .expect(200);

    const list = await request(app).get(`/api/recipes/${recipeId}/comments`);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({
      username: "owner",
      content: "Very tasty",
      is_owner: false,
    });

    await agent.delete(`/api/comments/${created.body.id}`).expect(204);
    expect(await Comment.countDocuments()).toBe(0);
  });

  it("stops other users editing or deleting a comment", async () => {
    const {agent, recipeId} = await recipeWithAgent();
    const other = await loggedInAs("other");
    const {body} = await agent
      .post(`/api/recipes/${recipeId}/comments`)
      .send({content: "Mine"})
      .expect(201);

    await other
      .put(`/api/comments/${body.id}`)
      .send({content: "Not yours"})
      .expect(404);
    await other.delete(`/api/comments/${body.id}`).expect(404);
  });
});

describe("profiles", () => {
  const profile = {display_name: "Sam", bio: "I cook", favourite_food: "Soup"};

  it("makes guests log in first (401)", async () => {
    await request(app).get("/api/profile").expect(401);
  });

  it("saves and returns the profile and picture", async () => {
    const agent = await loggedInAs("sam");
    await agent
      .put("/api/profile")
      .send({...profile, picture: PICTURE})
      .expect(200);

    const res = await agent.get("/api/profile").expect(200);
    expect(res.body).toEqual({username: "sam", ...profile, picture: PICTURE});

    const account = await agent.get("/api/account");
    expect(account.body.profile_picture).toBe(PICTURE);
  });

  it.each([
    ["a bio over 500 characters", {bio: "a".repeat(501)}],
    ["a missing field", {favourite_food: undefined}],
    ["a picture from another site", {picture: "https://evil.test/me.jpg"}],
  ])("rejects %s (400)", async (_label, change) => {
    const agent = await loggedInAs("sam");
    await agent
      .put("/api/profile")
      .send({...profile, ...change})
      .expect(400);
  });
});

describe("errors", () => {
  it("answers a body that isn't valid JSON with a 400, not a 500", async () => {
    const res = await request(app)
      .post("/api/login")
      .set("Content-Type", "application/json")
      .send('{"identifier": "sam",')
      .expect(400);
    expect(res.body).toEqual({error: "The request body isn't valid JSON."});
  });
});
