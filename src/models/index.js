const mongoose = require("mongoose");

// Requiring every model registers with Mongoose. Indexes (such as the unique ones on users, likes and favourites) are only built for models that have been loaded, so this file is the one place that loads them all.
require("./users");
require("./profiles");
require("./session");
require("./recipes");
require("./comment");
require("./like");
require("./favourite");
require("./user_preference");

// Creates any missing indexes for every model and waits for them to finish.
// Call once after connecting and before the server starts accepting requests.
// This only adds indexes, so it never drops or changes existing ones.
// If existing data already breaks a unique rule (for example two users with one email) it rejects, so a bad index fails at start-up.
async function buildIndexes() {
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
}

module.exports = {buildIndexes};
