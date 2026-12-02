// more tests for recipe.html (the basic ones are in pages.cy.ts)

const recipeTitles = [
  "Cheesy Spaghetti",
  "Crispy Sushi Roll",
  "Chicken Wrap",
  "Chicken Korma",
  "Salmon and Rice",
  "Eclairs",
  "Chickpea Salad",
];

describe("Recipe page", () => {
  beforeEach(() => {
    cy.stubApi();
  });

  recipeTitles.forEach((title, index) => {
    const id = index + 1;

    it(`shows the full recipe for id ${id} (${title})`, () => {
      cy.visit(`/recipe.html?id=${id}`);
      cy.get("#recipe-name").should("have.text", title);
      cy.title().should("eq", `${title} - Rooted Recipes`);
      cy.get("#recipe-img").should("have.attr", "alt", title);
      cy.get("#ingredients li").should("have.length.greaterThan", 0);
      cy.get("#instructions li").should("have.length.greaterThan", 0);
    });
  });

  it("shows the amount of each ingredient in bold", () => {
    cy.visit("/recipe.html?id=1");
    cy.get("#ingredients li")
      .first()
      .find("b")
      .should("have.text", "12 ounces");
    cy.get("#ingredients li")
      .first()
      .should("contain.text", "spaghetti noodles");
  });

  ["", "?id=abc", "?id=0", "?id=-1", "?id=1.5"].forEach((query) => {
    it(`says the recipe was not found for "recipe.html${query}"`, () => {
      cy.visit(`/recipe.html${query}`);
      cy.get("#recipe-name").should("have.text", "Recipe not found");
      cy.get("#ingredients li").should("have.length", 0);
      cy.get("#instructions li").should("have.length", 0);
    });
  });

  it("hides the picture when it fails to load", () => {
    cy.intercept("GET", "**/spaghetti.jpg", {statusCode: 404, body: ""});
    cy.visit("/recipe.html?id=1");
    cy.get("#recipe-img").should("have.css", "visibility", "hidden");
  });

  it("sends a guest to the home page from the Login button", () => {
    cy.visit("/recipe.html?id=1");
    cy.wait("@account");
    cy.get("#login-btn").should("have.text", "Login").click();
    cy.location("pathname").should("match", /^\/(index\.html)?$/);
  });

  it("logs out in place and hides the account links", () => {
    cy.intercept("GET", "/api/account", {
      statusCode: 200,
      body: {role: "User"},
    }).as("account");
    cy.visit("/recipe.html?id=1");
    cy.wait("@account");
    cy.get("#login-btn").should("have.text", "Logout").click();

    cy.wait("@logout");
    cy.get("#login-btn").should("have.text", "Login");
    cy.get(".logged-in-only").should("not.be.visible");
    cy.location("pathname").should("eq", "/recipe.html");
  });
});

export {};
