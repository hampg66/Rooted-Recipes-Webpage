const mongoose = require("mongoose");

async function connectDB(uri = process.env.MONGODB_URI) {
  if (typeof uri !== "string" || !uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  try {
    await mongoose.connect(uri);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("Error connecting to MongoDB:", err.message);
    throw err;
  }
}

module.exports = {connectDB};
