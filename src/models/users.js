const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },

    password_hash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    collection: "users",
    timestamps: true,
  },
);

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
