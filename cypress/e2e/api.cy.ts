// These tests talk to the running Express backend (src/index.jsx) directly,
// so start it first with `npm run server`. Change this if your backend
// listens on a different port.
const API = "http://127.0.0.1:3000";
const apiDomain = new URL(API).hostname;

type NewUser = {username: string; email: string; password: string};

// Users are saved in MongoDB, so they stay there between runs. Every test uses
// a fresh username/email to avoid clashing with earlier runs.
const uniqueUser = (): NewUser => {
  const suffix = `${Date.now()}${Cypress._.random(1000, 9999)}`;
  return {
    username: `user${suffix}`,
    email: `user${suffix}@example.com`,
    password: "pass123",
  };
};

const request = (
  method: "GET" | "POST",
  path: string,
  body?: Cypress.RequestBody,
) => cy.request({method, url: `${API}${path}`, body, failOnStatusCode: false});

const createUser = (body: Cypress.RequestBody) =>
  request("POST", "/api/users", body);

const login = (identifier: unknown, password: unknown) =>
  request("POST", "/api/login", {identifier, password});

const sessionCookie = () => cy.getCookie("session", {domain: apiDomain});

// The test accounts are saved in MongoDB, so remove them before and after the
// run. Doing it first also clears accounts left behind by an interrupted run.
// (the "deleteTestUsers" task is in cypress.config.ts)
before(() => {
  cy.task("deleteTestUsers");
});

after(() => {
  cy.task("deleteTestUsers");
});

describe("API: GET /api/account", () => {
  it("reports a Guest when there is no session", () => {
    request("GET", "/api/account").then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.deep.equal({role: "Guest"});
    });
  });

  it("treats an unknown session token as a Guest", () => {
    cy.setCookie("session", "not-a-real-token", {domain: apiDomain});
    request("GET", "/api/account").its("body.role").should("eq", "Guest");
  });
});

describe("API: POST /api/users", () => {
  it("creates an account and returns it without any password data", () => {
    const user = uniqueUser();
    createUser(user).then((res) => {
      expect(res.status).to.eq(201);
      expect(res.body).to.include({
        username: user.username,
        email: user.email,
        role: "User",
      });
      expect(res.body.id).to.be.a("string");
      expect(res.body.profile_picture).to.eq(null);
      expect(res.body.bio).to.eq("");
      expect(res.body).to.not.have.any.keys("password", "password_hash");
    });
  });

  it("does not log the new user in", () => {
    createUser(uniqueUser()).its("status").should("eq", 201);
    sessionCookie().should("not.exist");
  });

  it("trims the username and lowercases the email", () => {
    const user = uniqueUser();
    createUser({
      username: `  ${user.username}  `,
      email: user.email.toUpperCase(),
      password: user.password,
    }).then((res) => {
      expect(res.status).to.eq(201);
      expect(res.body.username).to.eq(user.username);
      expect(res.body.email).to.eq(user.email);
    });
  });

  it("stores the optional profile picture and bio", () => {
    createUser({
      ...uniqueUser(),
      bio: "I love baking",
      profile_picture: "https://example.com/me.png",
    }).then((res) => {
      expect(res.status).to.eq(201);
      expect(res.body.bio).to.eq("I love baking");
      expect(res.body.profile_picture).to.eq("https://example.com/me.png");
    });
  });

  const validBase = {
    username: "someone",
    email: "someone@example.com",
    password: "pass123",
  };
  const invalidBodies: Array<[string, Record<string, unknown>]> = [
    ["an empty body", {}],
    ["a missing username", {email: validBase.email, password: "pass123"}],
    ["a blank username", {...validBase, username: "   "}],
    ["a missing email", {username: "someone", password: "pass123"}],
    ["a blank email", {...validBase, email: "   "}],
    ["a missing password", {username: "someone", email: validBase.email}],
    ["an empty password", {...validBase, password: ""}],
    ["a non-string username", {...validBase, username: 123}],
    ["a non-string profile picture", {...validBase, profile_picture: 5}],
    ["a non-string bio", {...validBase, bio: {text: "hi"}}],
  ];

  invalidBodies.forEach(([label, body]) => {
    it(`rejects ${label}`, () => {
      createUser(body).then((res) => {
        expect(res.status).to.eq(400);
        expect(res.body.error).to.eq(
          "Username, email, and password are required.",
        );
      });
    });
  });

  it("rejects malformed JSON", () => {
    cy.request({
      method: "POST",
      url: `${API}/api/users`,
      body: "{not valid json",
      headers: {"Content-Type": "application/json"},
      failOnStatusCode: false,
    })
      .its("status")
      .should("eq", 400);
  });

  it("rejects a duplicate username", () => {
    const user = uniqueUser();
    createUser(user).its("status").should("eq", 201);
    createUser({...user, email: `other-${user.email}`}).then((res) => {
      expect(res.status).to.eq(409);
      expect(res.body.error).to.eq("Username and email must be unique.");
    });
  });

  it("rejects a duplicate email regardless of case", () => {
    const user = uniqueUser();
    createUser(user).its("status").should("eq", 201);
    createUser({
      ...user,
      username: `other-${user.username}`,
      email: user.email.toUpperCase(),
    }).then((res) => {
      expect(res.status).to.eq(409);
    });
  });
});

describe("API: POST /api/login", () => {
  let user: NewUser;

  before(() => {
    user = uniqueUser();
    createUser(user).its("status").should("eq", 201);
  });

  it("logs in with a username and sets a secure-by-default session cookie", () => {
    login(user.username, user.password).then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.include({
        username: user.username,
        email: user.email,
        role: "User",
      });
      expect(res.body).to.not.have.any.keys("password", "password_hash");
    });
    sessionCookie().should((cookie) => {
      expect(cookie, "session cookie").to.exist;
      expect(cookie?.httpOnly).to.eq(true);
      expect(cookie?.sameSite).to.eq("lax");
      expect(cookie?.value).to.have.length(64);
      // Cookie should last about 7 days
      expect(cookie?.expiry).to.be.greaterThan(
        Date.now() / 1000 + 6 * 24 * 60 * 60,
      );
    });
  });

  it("logs in with an email address, ignoring case", () => {
    login(user.email.toUpperCase(), user.password)
      .its("status")
      .should("eq", 200);
  });

  it("ignores spaces around the identifier", () => {
    login(`  ${user.username}  `, user.password)
      .its("status")
      .should("eq", 200);
  });

  it("makes /api/account return the logged-in user", () => {
    login(user.username, user.password);
    request("GET", "/api/account").then((res) => {
      expect(res.status).to.eq(200);
      expect(res.body).to.include({
        username: user.username,
        email: user.email,
        role: "User",
      });
      expect(res.body).to.not.have.any.keys("password", "password_hash");
    });
  });

  it("gives each login a different session token", () => {
    let first = "";
    login(user.username, user.password);
    sessionCookie().then((cookie) => {
      first = cookie?.value ?? "";
    });
    login(user.username, user.password);
    sessionCookie().should((cookie) => {
      expect(cookie?.value).to.not.eq(first);
    });
  });

  it("rejects a wrong password without setting a cookie", () => {
    login(user.username, "wrong-password").then((res) => {
      expect(res.status).to.eq(401);
      expect(res.body.error).to.eq("Invalid credentials.");
    });
    sessionCookie().should("not.exist");
  });

  it("gives the same error for an unknown user as for a wrong password", () => {
    let wrongPasswordBody: unknown;
    login(user.username, "wrong-password").then((res) => {
      wrongPasswordBody = res.body;
    });
    login("nobody-by-this-name", "pass123").then((res) => {
      expect(res.status).to.eq(401);
      expect(res.body).to.deep.equal(wrongPasswordBody);
    });
  });

  const invalidLogins: Array<[string, unknown, unknown]> = [
    ["no fields", undefined, undefined],
    ["a missing password", "someone", undefined],
    ["a missing identifier", undefined, "pass123"],
    ["a blank identifier", "   ", "pass123"],
    ["an empty password", "someone", ""],
    ["a numeric identifier", 123, "pass123"],
    ["an object as the identifier", {$ne: null}, "pass123"],
  ];

  invalidLogins.forEach(([label, identifier, password]) => {
    it(`rejects ${label}`, () => {
      login(identifier, password).then((res) => {
        expect(res.status).to.eq(400);
        expect(res.body.error).to.eq(
          "Username or email and password are required.",
        );
      });
    });
  });
});

describe("API: POST /api/logout", () => {
  let user: NewUser;

  before(() => {
    user = uniqueUser();
    createUser(user).its("status").should("eq", 201);
  });

  it("returns 204, clears the cookie and ends the session", () => {
    login(user.username, user.password).its("status").should("eq", 200);
    request("POST", "/api/logout").its("status").should("eq", 204);
    sessionCookie().should("not.exist");
    request("GET", "/api/account").its("body.role").should("eq", "Guest");
  });

  it("invalidates the session on the server, not just in the browser", () => {
    let token = "";
    login(user.username, user.password);
    sessionCookie().then((cookie) => {
      token = cookie?.value ?? "";
    });
    request("POST", "/api/logout").its("status").should("eq", 204);

    // Put the old token back, as if someone had copied it earlier
    cy.then(() => cy.setCookie("session", token, {domain: apiDomain}));
    request("GET", "/api/account").its("body.role").should("eq", "Guest");
  });

  it("still returns 204 when nobody is logged in", () => {
    request("POST", "/api/logout").its("status").should("eq", 204);
  });
});
