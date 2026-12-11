/// <reference types="cypress" />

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

// Default responses for the whole API. Individual tests override any of these
// by calling cy.intercept again (the most recently defined intercept wins).
Cypress.Commands.add("stubApi", () => {
  cy.intercept("GET", "/api/account", {
    statusCode: 200,
    body: {role: "Guest"},
  }).as("account");

  // pages only show sample
  cy.intercept("GET", "/api/recipes", {statusCode: 200, body: []}).as(
    "recipes",
  );
  cy.intercept("POST", "/api/recipes", {statusCode: 201, body: {}}).as(
    "createRecipe",
  );
  cy.intercept("GET", "/api/recipes/*", {
    statusCode: 404,
    body: {error: "Recipe not found."},
  }).as("recipe");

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
