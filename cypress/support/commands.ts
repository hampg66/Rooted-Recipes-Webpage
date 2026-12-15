/// <reference types="cypress" />

import sampleRecipes from "../../scripts/sample-recipes.json";

const recipes = sampleRecipes.map((r) => ({
  id: r._id,
  title: r.title,
  category: r.category,
  privacy: r.privacy,
  thumbnail_url: null,
  is_owner: false,
  description: "",
  prep_time_minutes: r.prepTimeMinutes,
  cook_time_minutes: r.cookTimeMinutes,
  servings: r.servings,
  ingredients: r.ingredients,
  steps: r.steps,
}));

declare global {
  namespace Cypress {
    interface Chainable {
      /** Stubs every API call the front end makes. Call it before cy.visit(). */
      stubApi(): Chainable<void>;
      /** Logs in through the login modal. Needs cy.stubApi() to have run first. */
      login(identifier?: string, password?: string): Chainable<void>;
    }
  }
}

// Default responses for the whole API.
Cypress.Commands.add("stubApi", () => {
  cy.intercept("GET", "/api/account", {
    statusCode: 200,
    body: {role: "Guest"},
  }).as("account");

  // pages only show sample
  cy.intercept("GET", "/api/recipes", {statusCode: 200, body: recipes}).as(
    "recipes",
  );
  cy.intercept("POST", "/api/recipes", {statusCode: 201, body: {}}).as(
    "createRecipe",
  );
  cy.intercept("GET", "/api/recipes/*", (req) => {
    const recipe = recipes.find((r) => req.url.endsWith(`/${r.id}`));
    if (recipe) req.reply({statusCode: 200, body: recipe});
    else req.reply({statusCode: 404, body: {error: "Recipe not found."}});
  }).as("recipe");

  cy.intercept("GET", "/api/recipes/*/comments", {
    statusCode: 200,
    body: [],
  }).as("comments");

  // remember likes and favourites between pages
  const saved: Record<string, Set<string>> = {
    like: new Set(),
    favourite: new Set(),
  };
  cy.intercept("GET", "/api/saved", (req) => {
    req.reply({
      statusCode: 200,
      body: {likes: [...saved.like], favourites: [...saved.favourite]},
    });
  }).as("saved");
  for (const kind of ["like", "favourite"]) {
    cy.intercept(`/api/recipes/*/${kind}`, (req) => {
      const id = req.url.split("/").at(-2) ?? "";
      if (req.method === "PUT") saved[kind].add(id);
      else saved[kind].delete(id);
      req.reply({statusCode: 204});
    }).as(kind);
  }

  cy.intercept("GET", "/api/profile", {
    statusCode: 200,
    body: {
      username: "jamesbakes",
      display_name: "James Brown",
      bio: "Baking breads, cakes and everything in between.",
      favourite_food: "",
      picture: null,
    },
  }).as("profile");

  cy.intercept("POST", "https://api.cloudinary.com/**", {
    statusCode: 200,
    body: {
      secure_url:
        "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794566827/pexels-shameel-mukkath-3421394-11161425.jpg",
    },
  }).as("upload");

  cy.intercept("POST", "/api/login", (req) => {
    req.reply({
      statusCode: 200,
      body: {id: 1, username: req.body.identifier, role: "User"},
    });
  }).as("loginRequest");

  cy.intercept("POST", "/api/logout", {statusCode: 204}).as("logout");

  cy.intercept("POST", "/api/users", {
    statusCode: 201,
    body: {id: 2, role: "User"},
  }).as("createUser");
});

// The login form's first field is named "identifier" (username or email).
Cypress.Commands.add("login", (identifier = "tester", password = "pass123") => {
  cy.get("#login-btn").click();
  cy.get("#login-form input[name=identifier]").type(identifier);
  cy.get("#login-form input[name=password]").type(password);
  cy.get("#login-form button[type=submit]").click();
  cy.wait("@loginRequest");
  cy.get("#login-btn").should("have.text", "Logout");
});

export {};
