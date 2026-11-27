const mongoose = require("mongoose");

const userPreferenceSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    dark_mode: {
      type: Boolean,
      default: false,
    },

    units: {
      type: String,
      enum: ["metric", "imperial"],
      default: "metric",
    },
  },
  {
    collection: "user_preferences",
    timestamps: true,
  },
);

module.exports =
  mongoose.models.UserPreference ||
  mongoose.model("UserPreference", userPreferenceSchema);
