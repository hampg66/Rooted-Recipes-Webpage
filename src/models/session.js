const mongoose = require("mongoose");

// Login sessions. Only a SHA-256 hash of the cookie token is stored, so a database leak does not hand out usable session cookies.
const sessionSchema = new mongoose.Schema(
  {
    token_hash: {
      type: String,
      required: true,
      unique: true,
    },

    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    expires_at: {
      type: Date,
      required: true,
    },
  },
  {
    collection: "sessions",
    timestamps: true,
  },
);

// TTL index: MongoDB deletes each session once expires_at has passed
sessionSchema.index({expires_at: 1}, {expireAfterSeconds: 0});

module.exports =
  mongoose.models.Session || mongoose.model("Session", sessionSchema);
