// tests for the recipe, likes, favourites, profile and add recipe pages

const asUser = () =>
  cy
    .intercept("GET", "/api/account", {statusCode: 200, body: {role: "User"}})
    .as("account");

describe("Recipe page", () => {
  beforeEach(() => {
    cy.stubApi();
  });

  it("shows the ingredients and instructions for the recipe in the URL", () => {
    cy.visit("/recipe.html?id=66b00000000000000000000b");
    cy.get("#recipe-name").should("have.text", "Crispy Sushi Roll");
    cy.title().should("eq", "Crispy Sushi Roll - Rooted Recipes");
    cy.get("#ingredients li").should("have.length", 8);
    cy.get("#ingredients li").first().should("contain.text", "2 cups");
    cy.get("#instructions li").should("have.length", 6);
  });

  it("says when the recipe does not exist", () => {
    cy.visit("/recipe.html?id=999");
    cy.get("#recipe-name").should("have.text", "Recipe not found");
  });

  it("only shows the account links to a logged-in user", () => {
    cy.visit("/recipe.html?id=66b00000000000000000000c");
    cy.wait("@account");
    cy.get(".logged-in-only").should("not.be.visible");

    asUser();
    cy.visit("/recipe.html?id=66b00000000000000000000c");
    cy.wait("@account");
    cy.get('.site-nav a[href="likes.html"]').should("be.visible");
    cy.get("#login-btn").should("have.text", "Logout");
  });
});

describe("Pages for logged-in users", () => {
  beforeEach(() => {
    cy.stubApi();
  });

  ["likes.html", "favourites.html", "profile.html", "add-recipe.html"].forEach(
    (path) => {
      it(`sends a guest from ${path} back to the home page`, () => {
        cy.visit(`/${path}`);
        cy.wait("@account");
        cy.location("pathname").should("match", /^\/(index\.html)?$/);
      });
    },
  );
});

describe("Likes and favourites", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.login();
  });

  it("lists only the liked recipes on the likes page", () => {
    cy.get(".card").eq(1).find('[aria-label="Like recipe"]').click();
    asUser();
    cy.get('.site-nav a[href="likes.html"]').click();
    cy.wait("@account");
    cy.get(".card").should("have.length", 1);
    cy.get(".card h3").should("have.text", "Crispy Sushi Roll");
  });

  it("lists only the saved recipes on the favourites page", () => {
    cy.get(".card").eq(4).find('[aria-label="Save recipe"]').click();
    asUser();
    cy.get('.site-nav a[href="favourites.html"]').click();
    cy.wait("@account");
    cy.get(".card").should("have.length", 1);
    cy.get(".card h3").should("have.text", "Salmon and Rice");
  });

  it("shows a message when nothing has been liked yet", () => {
    asUser();
    cy.visit("/likes.html");
    cy.wait("@account");
    cy.get(".card").should("have.length", 0);
    cy.get("#no-results").should("be.visible");
  });
});

describe("Profile and add recipe forms", () => {
  beforeEach(() => {
    cy.stubApi();
    asUser();
  });

  it("keeps profile changes after a reload", () => {
    cy.visit("/profile.html");
    cy.get("#bio").type("I like soup");
    cy.get("#profile-form button[type=submit]").click();
    cy.get("#message").should("have.text", "Profile updated!");
    cy.reload();
    cy.get("#bio").should("have.value", "I like soup");
  });

  it("has a dark mode button on the profile and add recipe pages", () => {
    ["/profile.html", "/add-recipe.html"].forEach((path) => {
      cy.visit(path);
      cy.get("#theme-btn").click();
      cy.get("html").should("have.attr", "data-theme", "dark");
      cy.get("#theme-btn").click();
      cy.get("html").should("not.have.attr", "data-theme");
    });
  });

  it("keeps the chosen theme when moving between pages", () => {
    cy.visit("/profile.html");
    cy.get("#theme-btn").click();

    [
      "/",
      "/recipe.html?id=66b00000000000000000000c",
      "/likes.html",
      "/favourites.html",
      "/add-recipe.html",
    ].forEach((path) => {
      cy.visit(path);
      cy.get("html").should("have.attr", "data-theme", "dark");
      cy.get("#theme-btn").should("contain.text", "☀");
    });

    cy.get("#theme-btn").click();
    cy.visit("/profile.html");
    cy.get("html").should("not.have.attr", "data-theme");
    cy.get("#theme-btn").should("contain.text", "🌙");
  });

  it("confirms a recipe was added privately or publicly", () => {
    cy.visit("/add-recipe.html");
    cy.get("#title").type("Toast");
    cy.contains("button", "Add Privately").click();
    cy.get("#message").should("have.text", "Recipe added privately!");

    cy.get("#title").type("Beans");
    cy.contains("button", "Add Publicly").click();
    cy.get("#message").should("have.text", "Recipe added publicly!");
  });
});
