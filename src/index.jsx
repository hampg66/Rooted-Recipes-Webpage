require("dotenv").config();

const express = require("express");
const crypto = require("node:crypto");
const {promisify} = require("node:util");
const {connectDB} = require("./config/database");
const app = express();

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

const users = [];

// token -> {userId, expiresAt}, currently lost on a restart
const SESSION_COOKIE = "session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const sessions = new Map();

// Generates a hash using a unique per user salt
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, KEY_LENGTH);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

// Comparison against a value produced by hashPassword
async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = String(stored).split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(
    password,
    Buffer.from(saltHex, "hex"),
    KEY_LENGTH,
  );
  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}

class Guest {
  constructor() {
    this.role = "Guest";
  }
}

class User {
  constructor({
    id,
    username,
    email,
    password,
    profile_picture = null,
    bio = null,
  }) {
    this.id = id;
    this.username = username;
    this.email = email;
    this.password = password;
    this.profile_picture = profile_picture;
    this.bio = bio;
    this.role = "User";
  }
}

class Recipes {
  constructor({
    id,
    title,
    description,
    privacy,
    prep_time_minutes,
    cook_time_minutes,
    servings,
    thumbnail_url,
    ingredients,
    instructions,
  }) {
    this.id = id;
    this.title = title;
    this.description = description;
    this.privacy = privacy;
    this.prep_time_minutes = prep_time_minutes;
    this.cook_time_minutes = cook_time_minutes;
    this.servings = servings;
    this.thumbnail_url = thumbnail_url;
    this.ingredients = ingredients;
    this.instructions = instructions;
  }
}

// dummy hash of a throwaway password, used to equalise login timing when the account doesn't exist
let DUMMY_HASH = "";
hashPassword(crypto.randomBytes(16).toString("hex")).then((h) => {
  DUMMY_HASH = h;
});

app.use(express.json());
// Reads a single cookie value from the Cookie header
function getCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

// Account details that are safe to send to the client (not the password)
function publicAccount(account) {
  if (!(account instanceof User)) return {role: account.role};
  return {
    id: account.id,
    username: account.username,
    email: account.email,
    profile_picture: account.profile_picture,
    bio: account.bio,
    role: account.role,
  };
}

// Resolve the session cookie to a User
// fall back to guest
app.use((req, res, next) => {
  req.account = new Guest();

  const token = getCookie(req, SESSION_COOKIE);
  const session = token && sessions.get(token);
  if (session) {
    if (session.expiresAt <= Date.now()) {
      sessions.delete(token);
    } else {
      const user = users.find((u) => u.id === session.userId);
      if (user) req.account = user;
    }
  }
  next();
});

app.get("/api/account", (req, res) => {
  res.json(publicAccount(req.account));
});

app.post("/api/users", async (req, res) => {
  const {username, email, password, profile_picture, bio} = req.body ?? {};

  if (
    typeof username !== "string" ||
    !username.trim() ||
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password ||
    (profile_picture !== undefined && typeof profile_picture !== "string") ||
    (bio !== undefined && typeof bio !== "string")
  ) {
    return res.status(400).json({
      error: "Username, email, and password are required.",
    });
  }

  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();
  if (
    users.some(
      (existingUser) =>
        existingUser.username === normalizedUsername ||
        existingUser.email === normalizedEmail,
    )
  ) {
    return res.status(409).json({
      error: "Username and email must be unique.",
    });
  }

  const user = new User({
    id: users.length + 1,
    username: normalizedUsername,
    email: normalizedEmail,
    password: await hashPassword(password),
    profile_picture,
    bio,
  });

  users.push(user);
  return res.status(201).json({
    id: user.id,
    username: user.username,
    email: user.email,
    profile_picture: user.profile_picture,
    bio: user.bio,
    role: user.role,
  });
});

app.post("/api/login", async (req, res) => {
  const {identifier, password} = req.body ?? {};

  if (
    typeof identifier !== "string" ||
    !identifier.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    return res.status(400).json({
      error: "Username or email and password are required.",
    });
  }

  // Accept either username or email
  const trimmed = identifier.trim();
  const lowered = trimmed.toLowerCase();
  const user = users.find((u) => u.username === trimmed || u.email === lowered);

  // always run a hash comparison so a differing response time doesn't reveal that an account exists
  // use one generic error for both failure cases
  const passwordOk = await verifyPassword(
    password,
    user ? user.password : DUMMY_HASH,
  );
  if (!user || !passwordOk) {
    return res.status(401).json({error: "Invalid credentials."});
  }

  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, {
    userId: user.id,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });

  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
  });
  return res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    profile_picture: user.profile_picture,
    bio: user.bio,
    role: user.role,
  });
});

// deletes the current session and clears the cookie
// should only be called when already logged out
app.post("/api/logout", (req, res) => {
  const token = getCookie(req, SESSION_COOKIE);
  if (token) sessions.delete(token);

  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return res.status(204).end();
});

async function startServer() {
  try {
    //This connects to the database and before the server starts
    await connectDB();

    const port = process.env.PORT || 3000;
    app.listen(port, () => {
      console.log(`Backend listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer().catch((error) => {});
}

module.exports = {
  app,
  Guest,
  User,
  Recipes,
  users,
  sessions,
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
};
