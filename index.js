const express = require("express");
const app = express();

const users = [];

class Guest {
  constructor() {
    this.role = "Guest";
  }
}

class User {
  constructor({id, username, password}) {
    this.id = id;
    this.username = username;
    this.password = password;
    this.role = "User";
  }
}

class Recipe {}

app.use(express.json());
app.use((req, res, next) => {
  req.account = new Guest();
  next();
});

app.get("/api/account", (req, res) => {
  res.json(req.account);
});

app.post("/api/users", (req, res) => {
  const {username, password} = req.body ?? {};

  if (
    typeof username !== "string" ||
    !username.trim() ||
    typeof password !== "string" ||
    !password
  ) {
    return res.status(400).json({
      error: "Username and password are required.",
    });
  }

  const user = new User({
    id: users.length + 1,
    username: username.trim(),
    password,
  });

  users.push(user);
  return res.status(201).json({
    id: user.id,
    username: user.username,
    role: user.role,
  });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Backend listening on port ${port}`);
  });
}

module.exports = {app, Guest, User, Recipe, users};
