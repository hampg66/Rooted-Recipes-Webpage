// recipes loaded from the database through the API

const id = "65f000000000000000000001";
const title = "Test Lasagne";

describe("Recipes from the database", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.intercept("GET", "/api/recipes", {
      statusCode: 200,
      body: [{id, title, category: "Pasta", thumbnail_url: null}],
    }).as("recipes");
    cy.intercept("GET", `/api/recipes/${id}`, {
      statusCode: 200,
      body: {
        id,
        title,
        category: "Pasta",
        thumbnail_url: null,
        ingredients: [
          {name: "lasagne sheets", quantity: "250", unit: "grams"},
          {name: "salt", quantity: "", unit: ""},
        ],
        steps: [{instruction: "Layer it"}, {instruction: "Bake it"}],
      },
    }).as("recipe");
  });

  it("shows them on the home page before the sample recipes", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 8);
    cy.get(".card h3").first().should("have.text", title);
    cy.get(".card h3 b").should("not.exist");
  });

  it("includes them in search and category filters", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 8);
    cy.get('[data-category="Pasta"]').click();
    cy.get(".card").should("have.length", 2);
    cy.get("#search").type("lasagne");
    cy.get(".card").should("have.length", 1);
  });

  it("opens the recipe page with its ingredients and steps", () => {
    cy.visit("/");
    cy.get(".card h3").first().should("have.text", title).click();
    cy.get("#recipe-name").should("have.text", title);
    cy.get("#ingredients li")
      .first()
      .should("have.text", "250 grams lasagne sheets");
    cy.get("#instructions li").should("have.length", 2);
    cy.get("#recipe-img").should("have.css", "visibility", "visible");
  });

  it("can be liked and then shows on the likes page", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 8);
    cy.login();
    cy.get(".card").first().find('[aria-label="Like recipe"]').click();
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    cy.visit("/likes.html");
    cy.get(".card h3").should("have.length", 1).and("have.text", title);
  });

  it("still shows the sample recipes when the API fails", () => {
    cy.intercept("GET", "/api/recipes", {statusCode: 503, body: {}}).as("down");
    cy.visit("/");
    cy.wait("@down");
    cy.get(".card").should("have.length", 7);
  });

  it("says so when a recipe page can't reach the server", () => {
    cy.intercept("GET", `/api/recipes/${id}`, {statusCode: 503, body: {}});
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#recipe-name").should("contain.text", "Could not load");
  });
});
