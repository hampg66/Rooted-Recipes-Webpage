const mongoose = require("mongoose");

const likeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    recipe_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Recipe",
      required: true,
    },
  },
  {
    collection: "likes",
    timestamps: true,
  },
);

// This prevents the same user liking the same recipe more than once
likeSchema.index({user_id: 1, recipe_id: 1}, {unique: true});

module.exports = mongoose.models.Like || mongoose.model("Like", likeSchema);
