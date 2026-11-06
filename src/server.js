require("dotenv").config();

const express = require("express");
const {connectDB} = require("./config/database");
const mongoose = require("mongoose");

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.send({message: "Recipe API is running"});
});

async function startServer() {
  await connectDB();

  app.listen(3000, () => {
    console.log("Server is running on port 3000");
  });
}
app.get("/api/test-db", async (req, res) => {
  try {
    const db = mongoose.connection.db;

    const result = await db.collection("users").findOne({});

    res.json({
      success: true,
      message: "Connected to MongoDB Atlas!",
      database: db.databaseName,
      sampleUser: result,
    });
  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

startServer();
