// editing and deleting your own recipes

import sampleRecipes from "../../scripts/sample-recipes.json";

const id = "66b000000000000000000004";
const recipe = {
  id,
  title: "Classic Banana Bread",
  description: "A soft banana loaf made with ripe bananas.",
  category: "Desserts",
  privacy: "private",
  is_owner: true,
  thumbnail_url: null,
  prep_time_minutes: 15,
  cook_time_minutes: 50,
  servings: 8,
  ingredients: [
    {name: "Ripe bananas", quantity: "3", unit: "bananas"},
    {name: "Plain flour", quantity: "200", unit: "g"},
  ],
  steps: [
    {instruction: "Heat the oven to 180°C and mash the bananas."},
    {instruction: "Pour into a loaf tin and bake for about 50 minutes."},
  ],
};

beforeEach(() => {
  cy.stubApi();
  cy.intercept("GET", "/api/account", {body: {role: "User"}});
  cy.intercept("GET", `/api/recipes/${id}`, {body: recipe}).as("recipe");
});

describe("Edit and delete buttons", () => {
  it("are shown to the owner", () => {
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#edit-btn").should("be.visible");
    cy.get("#delete-btn").should("be.visible");
  });

  it("are hidden from everyone else", () => {
    cy.intercept("GET", `/api/recipes/${id}`, {
      body: {...recipe, is_owner: false},
    });
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#recipe-name").should("have.text", recipe.title);
    cy.get("#owner-actions").should("not.be.visible");
  });
});

describe("Editing a recipe", () => {
  const save = () => cy.contains("button", "Save Changes").click();

  it("fills in the form with the recipe", () => {
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#edit-btn").click();
    cy.get("#page-heading").should("have.text", "Edit Recipe");
    cy.get("#title").should("have.value", "Classic Banana Bread");
    cy.get("#description").should(
      "have.value",
      "A soft banana loaf made with ripe bananas.",
    );
    cy.get("#category").should("have.value", "Desserts");
    cy.get("#privacy").should("have.value", "private");
    cy.get("#prep").should("have.value", "15");
    cy.get("#cook").should("have.value", "50");
    cy.get("#servings").should("have.value", "8");
    cy.get("#ingredients").should(
      "have.value",
      "3 bananas Ripe bananas\n200 g Plain flour",
    );
    cy.get("#instructions").should(
      "have.value",
      "Heat the oven to 180°C and mash the bananas.\nPour into a loaf tin and bake for about 50 minutes.",
    );
    cy.contains("button", "Add Privately").should("not.exist");
  });

  it("shows an ingredient that has no amount", () => {
    const spaghetti = sampleRecipes.find((r) => r.title === "Cheesy Spaghetti");
    cy.intercept("GET", `/api/recipes/${id}`, {
      body: {...recipe, ingredients: spaghetti?.ingredients},
    });
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#ingredients")
      .invoke("val")
      .should("match", /\nSalt and black pepper to taste$/);
  });

  it("saves the changes and goes back to the recipe", () => {
    cy.intercept("PUT", `/api/recipes/${id}`, {body: recipe}).as("save");
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#title").should("have.value", "Classic Banana Bread");
    cy.get("#title").clear().type("Eclairs");
    cy.get("#privacy").select("Everyone");
    cy.get("#ingredients").type("{moveToEnd}{enter}Butter");
    save();
    cy.wait("@save")
      .its("request.body")
      .should((body) => {
        expect(body.title).to.eq("Eclairs");
        expect(body.privacy).to.eq("public");
        expect(body.ingredients).to.deep.equal([
          ...recipe.ingredients,
          {name: "Butter"},
        ]);
      });
    cy.location("pathname").should("match", /\/recipe(\.html)?$/);
    cy.location("search").should("eq", `?id=${id}`);
  });

  it("only changes the picture when a new one is chosen", () => {
    cy.intercept("PUT", `/api/recipes/${id}`, {body: recipe}).as("save");
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#title").should("have.value", "Classic Banana Bread");
    save();
    cy.wait("@save")
      .its("request.body")
      .should("not.have.property", "thumbnail_url");

    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#title").should("have.value", "Classic Banana Bread");
    cy.get("#pic-input").selectFile("src/images/desserts.jpg", {force: true});
    save();
    cy.wait("@save")
      .its("request.body.thumbnail_url")
      .should("contain", "pexels-shameel-mukkath");
  });

  it("keeps a private recipe private when Enter is pressed", () => {
    cy.intercept("PUT", `/api/recipes/${id}`, {body: recipe}).as("save");
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#title").should("have.value", "Classic Banana Bread");
    cy.get("#title").type("{enter}");
    cy.wait("@save").its("request.body.privacy").should("eq", "private");
  });

  it("shows the error and keeps the changes when saving fails", () => {
    cy.intercept("PUT", `/api/recipes/${id}`, {statusCode: 500, body: {}});
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#title").should("have.value", "Classic Banana Bread");
    cy.get("#title").clear().type("Eclairs");
    save();
    cy.get("#message").should("contain.text", "Could not save");
    cy.get("#title").should("have.value", "Eclairs");
  });

  it("does not let someone edit a recipe they don't own", () => {
    cy.intercept("GET", `/api/recipes/${id}`, {
      body: {...recipe, is_owner: false},
    });
    cy.visit(`/add-recipe.html?id=${id}`);
    cy.get("#message").should("contain.text", "only edit your own");
    cy.get("#title").should("have.value", "");
    cy.contains("button", "Save Changes").should("be.disabled");
  });
});

describe("Deleting a recipe", () => {
  beforeEach(() => {
    cy.intercept("DELETE", `/api/recipes/${id}`, {statusCode: 204}).as(
      "delete",
    );
    cy.visit(`/recipe.html?id=${id}`);
    cy.get("#delete-btn").should("be.visible");
  });

  it("asks first, then deletes it and goes to the home page", () => {
    cy.on("window:confirm", (text) => {
      expect(text).to.contain("Classic Banana Bread");
      return true;
    });
    cy.get("#delete-btn").click();
    cy.wait("@delete");
    cy.location("pathname").should("match", /^\/(index\.html)?$/);
  });

  it("does nothing if the user cancels", () => {
    cy.on("window:confirm", () => false);
    cy.get("#delete-btn").click();
    cy.get("@delete.all").should("have.length", 0);
    cy.get("#recipe-name").should("have.text", "Classic Banana Bread");
  });

  it("shows an error if it can't be deleted", () => {
    cy.intercept("DELETE", `/api/recipes/${id}`, {statusCode: 500, body: {}});
    cy.get("#delete-btn").click();
    cy.get("#owner-message").should("contain.text", "Could not delete");
    cy.get("#delete-btn").should("be.enabled");
  });
});

export {};
