// adding the sample recipes to the database, skipping any already there
require("dotenv").config({quiet: true});
const mongoose = require("mongoose");
const {connectDB} = require("../src/config/database");
const Recipe = require("../src/models/recipes");
const sampleRecipes = require("./sample-recipes.json");

async function seedRecipes(write) {
  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  await connectDB();
  console.log(`Database: ${mongoose.connection.name}`);

  for (const sample of sampleRecipes) {
    const recipe = new Recipe(sample);
    await recipe.validate();

    const existing = await Recipe.exists({
      $or: [{_id: recipe._id}, {title: recipe.title}],
    });
    if (existing) {
      console.log(`Skipped (already there): ${recipe.title}`);
    } else if (write) {
      await recipe.save();
      console.log(`Added: ${recipe.title}`);
    } else {
      console.log(`Would add: ${recipe.title}`);
    }
  }
}

seedRecipes(process.argv.includes("--write"))
  .catch((error) => {
    console.error("Could not add the recipes:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
