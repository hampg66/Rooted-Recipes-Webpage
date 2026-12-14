// recipes loaded from the database through the API

const id = "66b000000000000000000002";
const title = "Quick Tomato Pasta";

describe("Recipes from the database", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.intercept("GET", "/api/recipes", {
      statusCode: 200,
      body: [
        {id, title, category: "Pasta", thumbnail_url: null},
        {
          id: "66b000000000000000000006",
          title: "Chickpea Salad",
          category: "Vegan",
        },
      ],
    }).as("recipes");
    cy.intercept("GET", `/api/recipes/${id}`, {
      statusCode: 200,
      body: {
        id,
        title,
        category: "Pasta",
        thumbnail_url: null,
        description: "A simple tomato and garlic pasta for busy evenings.",
        prep_time_minutes: 10,
        cook_time_minutes: 20,
        servings: 2,
        ingredients: [
          {name: "Pasta", quantity: "200", unit: "g"},
          {name: "Chopped tomatoes", quantity: "1", unit: "400g tin"},
        ],
        steps: [
          {instruction: "Cook the pasta according to the packet instructions."},
          {instruction: "Gently fry the garlic in olive oil."},
        ],
      },
    }).as("recipe");
  });

  it("shows them on the home page in order", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 2);
    cy.get(".card h3").first().should("have.text", title);
    cy.get(".card h3 b").should("not.exist");
  });

  it("includes them in search and category filters", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 2);
    cy.get('[data-category="Pasta"]').click();
    cy.get(".card h3").should("have.text", title);
    cy.get("#search").type("salad");
    cy.get("#no-results").should("be.visible");
    cy.get('[data-category="Pasta"]').click();
    cy.get(".card h3").should("have.text", "Chickpea Salad");
  });

  it("opens the recipe page with its ingredients and steps", () => {
    cy.visit("/");
    cy.get(".card h3").first().should("have.text", title).click();
    cy.get("#recipe-name").should("have.text", title);
    cy.get("#ingredients li").first().should("have.text", "200 g Pasta");
    cy.get("#instructions li").should("have.length", 2);
    cy.get("#recipe-img").should("have.css", "visibility", "visible");
  });

  it("shows the description, times and servings", () => {
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#recipe-description").should(
      "have.text",
      "A simple tomato and garlic pasta for busy evenings.",
    );
    cy.get("#recipe-details").should(
      "have.text",
      "Prep 10 min · Cook 20 min · Serves 2",
    );
  });

  it("leaves out the details that were not filled in", () => {
    cy.intercept("GET", `/api/recipes/${id}`, {
      statusCode: 200,
      body: {
        id,
        title: "Greek-Style Salad",
        description: "",
        prep_time_minutes: 15,
        cook_time_minutes: 0,
        servings: 2,
      },
    });
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#recipe-details").should("have.text", "Prep 15 min · Serves 2");
    cy.get("#recipe-description").should("not.be.visible");
  });

  it("can be liked and then shows on the likes page", () => {
    cy.visit("/");
    cy.get(".card").should("have.length", 2);
    cy.login();
    cy.get(".card").first().find('[aria-label="Like recipe"]').click();
    cy.wait("@like");
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    cy.visit("/likes.html");
    cy.get(".card h3").should("have.length", 1).and("have.text", title);
  });

  it("says so when the recipes can't be loaded", () => {
    cy.intercept("GET", "/api/recipes", {statusCode: 503, body: {}}).as("down");
    cy.visit("/");
    cy.wait("@down");
    cy.get(".card").should("not.exist");
    cy.get("#no-results").should("contain.text", "Could not load the recipes");
  });

  it("says so when a recipe page can't reach the server", () => {
    cy.intercept("GET", `/api/recipes/${id}`, {statusCode: 503, body: {}});
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#recipe-name").should("contain.text", "Could not load");
  });
});
