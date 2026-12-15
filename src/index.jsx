const express = require("express");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const {promisify} = require("node:util");
const {connectDB} = require("./config/database");
const {buildIndexes} = require("./models");
const UserModel = require("./models/users");
const Comment = require("./models/comment");
const Favourite = require("./models/favourite");
const Like = require("./models/like");
const Profile = require("./models/profiles");
const Recipe = require("./models/recipes");
const Session = require("./models/session");
const {log, errorFields, requestLogger} = require("./monitoring");
const app = express();

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

// Sessions live in MongoDB (see models/session.js)
const SESSION_COOKIE = "session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// The cookie holds a random token, the database only stores its hash
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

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

// Dummy hash used to equalise login timing when the account doesn't exist
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise ??= hashPassword(crypto.randomBytes(16).toString("hex"));
  return dummyHashPromise;
}

app.use(requestLogger);
app.use(express.json());

// health check for uptime monitors
app.get("/api/health", async (req, res) => {
  const start = performance.now();
  try {
    await mongoose.connection.db.admin().ping();
    return res.json({
      status: "ok",
      database: "up",
      database_ms: Math.round(performance.now() - start),
    });
  } catch (error) {
    log("error", "health_check_failed", {
      request_id: req.id,
      ...errorFields(error),
    });
    return res.status(503).json({status: "error", database: "down"});
  }
});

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

const OUR_PICTURES =
  /^https:\/\/res\.cloudinary\.com\/ydpwb2qg\/image\/upload\/[\w./%~-]+$/;

// pictures on cloudinary account
function isOurPicture(url) {
  return typeof url === "string" && url.length <= 500 && OUR_PICTURES.test(url);
}

function safePicture(url) {
  return isOurPicture(url) ? url : null;
}

// Builds the User the rest of the app uses from the database documents. bio and avatar are kept in the separate profiles collection
async function toAccount(userDoc) {
  const profile = await Profile.findOne({user_id: userDoc._id});
  return new User({
    id: String(userDoc._id),
    username: userDoc.username,
    email: userDoc.email,
    profile_picture: safePicture(profile?.avatar_url),
    bio: profile?.bio ?? null,
  });
}

// Resolve the session cookie to a User, else fall back to guest
app.use(async (req, res, next) => {
  req.account = new Guest();

  const token = getCookie(req, SESSION_COOKIE);
  if (!token) return next();

  const session = await Session.findOne({token_hash: hashToken(token)});
  if (!session) return next();

  if (session.expires_at <= new Date()) {
    await Session.deleteOne({_id: session._id});
    return next();
  }

  const userDoc = await UserModel.findById(session.user_id);
  if (userDoc) req.account = await toAccount(userDoc);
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
  // handle the duplicate error.
  let userDoc;
  try {
    userDoc = await UserModel.create({
      username: normalizedUsername,
      email: normalizedEmail,
      password_hash: await hashPassword(password),
    });
  } catch (error) {
    if (error?.code === 11000) {
      log("warn", "signup_duplicate", {request_id: req.id});
      return res.status(409).json({
        error: "Username and email must be unique.",
      });
    }
    throw error;
  }

  try {
    await Profile.create({
      user_id: userDoc._id,
      bio: bio ?? "",
      avatar_url: profile_picture ?? null,
    });
  } catch (error) {
    // don't leave a user without a profile behind
    await UserModel.deleteOne({_id: userDoc._id});
    throw error;
  }

  log("info", "signup", {request_id: req.id, user_id: String(userDoc._id)});
  return res.status(201).json(publicAccount(await toAccount(userDoc)));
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
  // password_hash is excluded from queries by default, so ask for it explicitly
  const userDoc = await UserModel.findOne({
    $or: [{username: trimmed}, {email: lowered}],
  }).select("+password_hash");

  // always run a hash comparison so a differing response time doesn't reveal that an account exists
  // use one generic error for both failure cases
  const passwordOk = await verifyPassword(
    password,
    userDoc ? userDoc.password_hash : await getDummyHash(),
  );
  if (!userDoc || !passwordOk) {
    // log only why it failed
    log("warn", "login_failed", {
      request_id: req.id,
      reason: userDoc ? "wrong_password" : "unknown_account",
    });
    return res.status(401).json({error: "Invalid credentials."});
  }

  const token = crypto.randomBytes(32).toString("hex");
  await Session.create({
    token_hash: hashToken(token),
    user_id: userDoc._id,
    expires_at: new Date(Date.now() + SESSION_TTL_MS),
  });

  log("info", "login", {request_id: req.id, user_id: String(userDoc._id)});
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
  });
  return res.json(publicAccount(await toAccount(userDoc)));
});

// deletes the current session and clears the cookie
// succeeds even if the user is already logged out
app.post("/api/logout", async (req, res) => {
  const token = getCookie(req, SESSION_COOKIE);
  if (token) await Session.deleteOne({token_hash: hashToken(token)});
  if (req.account instanceof User) {
    log("info", "logout", {request_id: req.id, user_id: req.account.id});
  }

  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return res.status(204).end();
});

// ---------- Recipes ----------
// null also matches recipes with no privacy field
const PUBLIC_ONLY = {privacy: {$in: ["public", null]}};

// Guests see the public recipes, users also see their own private ones
function visibleTo(account) {
  if (!(account instanceof User)) return PUBLIC_ONLY;
  return {$or: [PUBLIC_ONLY, {user_id: account.id}]};
}

// Recipes added by hand in Atlas skip the validation
function recipeSummary(doc) {
  return {
    id: String(doc._id),
    title: String(doc.title ?? "Untitled recipe"),
    category: doc.category ?? null,
    privacy: doc.privacy ?? "public",
    thumbnail_url: doc.thumbnail_url ?? null,
  };
}

function recipeDetails(doc, account) {
  return {
    ...recipeSummary(doc),
    is_owner: account instanceof User && String(doc.user_id) === account.id,
    description: doc.description ?? "",
    prep_time_minutes: doc.prepTimeMinutes ?? 0,
    cook_time_minutes: doc.cookTimeMinutes ?? 0,
    servings: doc.servings ?? 1,
    ingredients: (doc.ingredients ?? []).filter(Boolean),
    steps: (doc.steps ?? []).filter(Boolean),
  };
}

// every recipe visitor can see, newest first
app.get("/api/recipes", async (req, res) => {
  const docs = await Recipe.find(visibleTo(req.account))
    .select("title category privacy thumbnail_url")
    .sort({_id: -1})
    .lean();
  res.json(docs.map(recipeSummary));
});

async function findVisibleRecipe(req) {
  const {id} = req.params;
  if (!mongoose.isValidObjectId(id)) return null;
  return Recipe.findOne({_id: id, ...visibleTo(req.account)}).lean();
}

// someone else's private recipe gets the same 404 as a missing one, so its still private
app.get("/api/recipes/:id", async (req, res) => {
  const doc = await findVisibleRecipe(req);
  if (!doc) return res.status(404).json({error: "Recipe not found."});
  return res.json(recipeDetails(doc, req.account));
});

// checks a recipe sent by the form
function readRecipe(body) {
  const {
    title,
    description,
    category,
    privacy,
    prep_time_minutes,
    cook_time_minutes,
    servings,
    ingredients,
    steps,
    thumbnail_url,
  } = body ?? {};

  if (typeof title !== "string" || !title.trim()) {
    return {error: "A title is required."};
  }
  // never make a recipe public on accident
  if (privacy !== "public" && privacy !== "private") {
    return {error: "Choose public or private."};
  }
  if (thumbnail_url !== undefined && !isOurPicture(thumbnail_url)) {
    return {error: "That picture can't be used."};
  }

  return {
    fields: {
      title,
      description,
      category,
      privacy,
      prepTimeMinutes: prep_time_minutes,
      cookTimeMinutes: cook_time_minutes,
      servings,
      ingredients,
      steps,
      ...(thumbnail_url && {thumbnail_url}),
    },
  };
}

function ownedByUser(req) {
  return {_id: req.params.id, user_id: req.account.id};
}

function requireUser(req, res, next) {
  if (req.account instanceof User) return next();
  return res.status(401).json({error: "Please log in first."});
}

function requireValidId(req, res, next) {
  if (mongoose.isValidObjectId(req.params.id)) return next();
  return res.status(404).json({error: "Not found."});
}

app.post("/api/recipes", requireUser, async (req, res) => {
  const {error, fields} = readRecipe(req.body);
  if (error) return res.status(400).json({error});

  try {
    const doc = await Recipe.create({...fields, user_id: req.account.id});
    return res.status(201).json(recipeDetails(doc, req.account));
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({error: "Some recipe details are invalid."});
    }
    throw err;
  }
});

app.put("/api/recipes/:id", requireUser, requireValidId, async (req, res) => {
  const {error, fields} = readRecipe(req.body);
  if (error) return res.status(400).json({error});

  const doc = await Recipe.findOne(ownedByUser(req));
  if (!doc) return res.status(404).json({error: "Recipe not found."});

  try {
    await doc.set(fields).save();
  } catch (err) {
    if (err instanceof mongoose.Error.ValidationError) {
      return res.status(400).json({error: "Some recipe details are invalid."});
    }
    throw err;
  }
  return res.json(recipeDetails(doc, req.account));
});

app.delete(
  "/api/recipes/:id",
  requireUser,
  requireValidId,
  async (req, res) => {
    const {deletedCount} = await Recipe.deleteOne(ownedByUser(req));
    if (!deletedCount) {
      return res.status(404).json({error: "Recipe not found."});
    }
    for (const Model of [Comment, Like, Favourite]) {
      await Model.deleteMany({recipe_id: req.params.id}).catch(console.error);
    }
    return res.status(204).end();
  },
);

// ---------- Likes and favourites ----------
async function savedRecipeIds(Model, account) {
  const docs = await Model.find({user_id: account.id})
    .select("recipe_id")
    .lean();
  return docs.map((d) => String(d.recipe_id));
}

// the ids of the recipes the user has liked and favourited
app.get("/api/saved", requireUser, async (req, res) => {
  res.json({
    likes: await savedRecipeIds(Like, req.account),
    favourites: await savedRecipeIds(Favourite, req.account),
  });
});

for (const [path, Model] of [
  ["/api/recipes/:id/like", Like],
  ["/api/recipes/:id/favourite", Favourite],
]) {
  app.put(path, requireUser, async (req, res) => {
    const recipe = await findVisibleRecipe(req);
    if (!recipe) return res.status(404).json({error: "Recipe not found."});

    try {
      await Model.create({user_id: req.account.id, recipe_id: recipe._id});
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
    return res.status(204).end();
  });

  app.delete(path, requireUser, requireValidId, async (req, res) => {
    await Model.deleteOne({user_id: req.account.id, recipe_id: req.params.id});
    return res.status(204).end();
  });
}

// ---------- Profiles ----------
const PROFILE_LIMITS = {display_name: 50, bio: 500, favourite_food: 100};

// checks a profile sent by the form
function readProfile(body) {
  const fields = {};
  for (const [name, limit] of Object.entries(PROFILE_LIMITS)) {
    const value = body?.[name];
    if (typeof value !== "string" || value.trim().length > limit) {
      return {error: "Some profile details are invalid or too long."};
    }
    fields[name] = value.trim();
  }

  // no picture sent means it stays the same
  const picture = body.picture;
  if (picture !== undefined) {
    if (picture !== null && !isOurPicture(picture)) {
      return {error: "That picture can't be used."};
    }
    fields.avatar_url = picture;
  }
  return {fields};
}

function publicProfile(doc, account) {
  return {
    username: account.username,
    display_name: doc?.display_name ?? "",
    bio: doc?.bio ?? "",
    favourite_food: doc?.favourite_food ?? "",
    picture: safePicture(doc?.avatar_url),
  };
}

app.get("/api/profile", requireUser, async (req, res) => {
  const doc = await Profile.findOne({user_id: req.account.id}).lean();
  res.json(publicProfile(doc, req.account));
});

app.put("/api/profile", requireUser, async (req, res) => {
  const {error, fields} = readProfile(req.body);
  if (error) return res.status(400).json({error});

  const doc = await Profile.findOneAndUpdate(
    {user_id: req.account.id},
    {$set: fields},
    {upsert: true, returnDocument: "after", runValidators: true},
  );
  return res.json(publicProfile(doc, req.account));
});

// ---------- Comments ----------
const MAX_COMMENT_LENGTH = 1000;

function checkComment(content) {
  if (typeof content !== "string" || !content.trim()) {
    return "Please write a comment.";
  }
  if (content.trim().length > MAX_COMMENT_LENGTH) {
    return `Comments can be up to ${MAX_COMMENT_LENGTH} characters.`;
  }
  return null;
}

function publicComment(doc, author, account) {
  const {createdAt, updatedAt} = doc;
  return {
    id: String(doc._id),
    username: author?.username ?? "Deleted user",
    picture: author?.profile_picture ?? null,
    content: doc.content ?? "",
    created_at: createdAt ?? doc._id.getTimestamp(),
    edited: Boolean(createdAt && updatedAt && updatedAt > createdAt),
    is_owner: account instanceof User && String(doc.user_id) === account.id,
  };
}

// a recipe's comments
app.get("/api/recipes/:id/comments", async (req, res) => {
  const recipe = await findVisibleRecipe(req);
  if (!recipe) return res.status(404).json({error: "Recipe not found."});

  const docs = await Comment.find({recipe_id: recipe._id})
    .sort({_id: -1})
    .lean();
  const userIds = docs.map((d) => d.user_id);
  const users = await UserModel.find({_id: {$in: userIds}})
    .select("username")
    .lean();
  const profiles = await Profile.find({user_id: {$in: userIds}})
    .select("user_id avatar_url")
    .lean();
  const pictures = new Map(
    profiles.map((p) => [String(p.user_id), safePicture(p.avatar_url)]),
  );
  const authors = new Map(
    users.map((u) => [
      String(u._id),
      {username: u.username, profile_picture: pictures.get(String(u._id))},
    ]),
  );

  return res.json(
    docs.map((d) =>
      publicComment(d, authors.get(String(d.user_id)), req.account),
    ),
  );
});

app.post("/api/recipes/:id/comments", requireUser, async (req, res) => {
  const content = req.body?.content;
  const error = checkComment(content);
  if (error) return res.status(400).json({error});

  const recipe = await findVisibleRecipe(req);
  if (!recipe) return res.status(404).json({error: "Recipe not found."});

  const doc = await Comment.create({
    user_id: req.account.id,
    recipe_id: recipe._id,
    content,
  });
  return res.status(201).json(publicComment(doc, req.account, req.account));
});

app.put("/api/comments/:id", requireUser, requireValidId, async (req, res) => {
  const content = req.body?.content;
  const error = checkComment(content);
  if (error) return res.status(400).json({error});

  const doc = await Comment.findOne(ownedByUser(req));
  if (!doc) return res.status(404).json({error: "Comment not found."});

  await doc.set({content}).save();
  return res.json(publicComment(doc, req.account, req.account));
});

app.delete(
  "/api/comments/:id",
  requireUser,
  requireValidId,
  async (req, res) => {
    const {deletedCount} = await Comment.deleteOne(ownedByUser(req));
    if (!deletedCount) {
      return res.status(404).json({error: "Comment not found."});
    }
    return res.status(204).end();
  },
);

// Any unexpected error
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({error: "The request body isn't valid JSON."});
  }
  log("error", "unhandled_error", {
    request_id: req.id,
    method: req.method,
    path: req.path,
    ...errorFields(err),
  });
  res.status(500).json({error: "Something went wrong. Please try again."});
});

async function startServer() {
  try {
    // Load local .env values only when starting the local Express server.
    require("dotenv").config();
    //This connects to the database and before the server starts
    await connectDB();

    // Build the unique indexes (username, email, one like per user and recipe, ...) and the session TTL index
    await buildIndexes();

    const port = process.env.PORT || 3000;
    app.listen(port, () => {
      console.log(`Backend listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

// startServer logs its own errors
if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  Guest,
  User,
  Recipes,
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
};
