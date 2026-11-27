const mongoose = require("mongoose");

const favouriteSchema = new mongoose.Schema(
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
    collection: "favourites",
    timestamps: true,
  },
);

// This prevents the same user favouriting the same recipe more than once.
favouriteSchema.index({user_id: 1, recipe_id: 1}, {unique: true});

module.exports =
  mongoose.models.Favourite || mongoose.model("Favourite", favouriteSchema);
