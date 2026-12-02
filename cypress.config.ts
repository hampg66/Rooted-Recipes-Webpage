import {defineConfig} from "cypress";
import {MongoClient} from "mongodb";
import "dotenv/config";

// api.cy.ts creates every test account in exactly this format: the username is
// "user" followed by 17 digits (13 from Date.now() and 4 random ones), and the
// email is that username followed by @example.com.
// Both must match exactly before anything is deleted.
const TEST_USERNAME = /^user\d{17}$/;
const TEST_EMAIL = /^user\d{17}@example\.com$/;

// Removes the test accounts, plus their profiles and sessions
async function deleteTestUsers() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set, check your .env file");

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db();
    const candidates = await db
      .collection("users")
      .find(
        {email: TEST_EMAIL, username: TEST_USERNAME},
        {projection: {username: 1, email: 1}},
      )
      .toArray();
    // the email must be the username plus @example.com, nothing else
    const ids = candidates
      .filter((user) => user.email === `${user.username}@example.com`)
      .map((user) => user._id);
    if (ids.length === 0) return 0;

    await db.collection("sessions").deleteMany({user_id: {$in: ids}});
    await db.collection("profiles").deleteMany({user_id: {$in: ids}});
    await db.collection("users").deleteMany({_id: {$in: ids}});
    return ids.length;
  } finally {
    await client.close();
  }
}

export default defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:4173",
    specPattern: "cypress/e2e/**/*.cy.ts",
    video: false,
    setupNodeEvents(on) {
      on("task", {deleteTestUsers});
    },
  },
});
