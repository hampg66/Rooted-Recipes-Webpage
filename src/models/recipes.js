const mongoose = require("mongoose");

const ingredientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    quantity: {
      type: String,
      default: "",
    },

    unit: {
      type: String,
      default: "",
    },
  },
  {_id: false},
);

const stepSchema = new mongoose.Schema(
  {
    instruction: {
      type: String,
      required: true,
    },
  },
  {_id: false},
);

const recipeSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    // one of the category tiles on the home page
    category: {
      type: String,
      default: null,
    },

    privacy: {
      type: String,
      enum: ["public", "private"],
      default: "public",
    },

    prepTimeMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },

    cookTimeMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },

    servings: {
      type: Number,
      min: 1,
      default: 1,
    },

    thumbnail_url: {
      type: String,
      default: null,
    },

    ingredients: {
      type: [ingredientSchema],
      default: [],
    },

    steps: {
      type: [stepSchema],
      default: [],
    },
  },
  {
    collection: "recipes",
    timestamps: true,
  },
);

module.exports =
  mongoose.models.Recipe || mongoose.model("Recipe", recipeSchema);
