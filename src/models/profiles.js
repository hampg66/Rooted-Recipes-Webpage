const mongoose = require("mongoose");

const profileSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    display_name: {
      type: String,
      trim: true,
      default: "",
    },

    bio: {
      type: String,
      default: "",
    },

    favourite_food: {
      type: String,
      trim: true,
      default: "",
    },

    avatar_url: {
      type: String,
      default: null,
    },
  },
  {
    collection: "profiles",
    timestamps: true,
  },
);

module.exports =
  mongoose.models.Profile || mongoose.model("Profile", profileSchema);
