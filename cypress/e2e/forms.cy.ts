// tests for the profile and add recipe forms
// (both pages only save to localStorage for now, see the TODOs in src/)

const asUser = () =>
  cy
    .intercept("GET", "/api/account", {statusCode: 200, body: {role: "User"}})
    .as("account");

// a 1x1 transparent PNG, small enough to use as a test upload
const tinyPng = Cypress.Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==",
  "base64",
);

const picture = () => ({
  contents: tinyPng,
  fileName: "pic.png",
  mimeType: "image/png",
});

const savedJson = (win: Window, key: string) =>
  JSON.parse(win.localStorage.getItem(key) ?? "null");

describe("Profile form", () => {
  beforeEach(() => {
    cy.stubApi();
    asUser();
  });

  it("starts empty when nothing has been saved", () => {
    cy.visit("/profile.html");
    cy.get("#username").should("have.value", "");
    cy.get("#name").should("have.value", "");
    cy.get("#bio").should("have.value", "");
    cy.get("#food").should("have.value", "");
    cy.get("#message").should("have.text", "");
  });

  it("saves every field to localStorage", () => {
    cy.visit("/profile.html");
    cy.get("#username").type("randyrando");
    cy.get("#name").type("Randal Random");
    cy.get("#bio").type("I like soup");
    cy.get("#food").type("Pasta");
    cy.get("#profile-form button[type=submit]").click();

    cy.get("#message").should("have.text", "Profile updated!");
    cy.window().then((win) => {
      expect(savedJson(win, "profile")).to.deep.equal({
        username: "randyrando",
        name: "Randal Random",
        bio: "I like soup",
        food: "Pasta",
      });
    });
  });

  it("fills the form from a saved profile", () => {
    cy.visit("/profile.html", {
      onBeforeLoad(win) {
        win.localStorage.setItem(
          "profile",
          JSON.stringify({
            username: "randyrando",
            name: "Randal Random",
            bio: "I like soup",
            food: "Pasta",
          }),
        );
      },
    });
    cy.get("#username").should("have.value", "randyrando");
    cy.get("#name").should("have.value", "Randal Random");
    cy.get("#bio").should("have.value", "I like soup");
    cy.get("#food").should("have.value", "Pasta");
  });

  it("starts empty when the saved profile is corrupt", () => {
    cy.visit("/profile.html", {
      onBeforeLoad(win) {
        win.localStorage.setItem("profile", "{not json");
      },
    });
    cy.get("#username").should("have.value", "");
    cy.get("#bio").should("have.value", "");
  });

  it("overwrites an earlier value instead of adding to it", () => {
    cy.visit("/profile.html");
    cy.get("#bio").type("First bio");
    cy.get("#profile-form button[type=submit]").click();
    cy.get("#bio").clear().type("Second bio");
    cy.get("#profile-form button[type=submit]").click();

    cy.window().then((win) => {
      expect(savedJson(win, "profile").bio).to.equal("Second bio");
    });
  });

  it("shows a chosen picture and keeps it after saving and reloading", () => {
    cy.visit("/profile.html");
    cy.get("#pic-input").selectFile(picture(), {force: true});
    cy.get("#pic-circle")
      .should("have.css", "background-image")
      .and("include", "data:image/png");

    cy.get("#profile-form button[type=submit]").click();
    cy.get("#message").should("have.text", "Profile updated!");
    cy.reload();
    cy.get("#pic-circle")
      .should("have.css", "background-image")
      .and("include", "data:image/png");
  });

  it("asks for a smaller picture when localStorage is full", () => {
    cy.visit("/profile.html", {
      onBeforeLoad(win) {
        cy.stub(win.Storage.prototype, "setItem")
          .withArgs("profile")
          .throws(new Error("QuotaExceededError"));
      },
    });
    cy.get("#bio").type("Too much");
    cy.get("#profile-form button[type=submit]").click();
    cy.get("#message").should(
      "have.text",
      "Picture is too big, try a smaller one.",
    );
  });
});

describe("Add recipe form", () => {
  beforeEach(() => {
    cy.stubApi();
    asUser();
    cy.visit("/add-recipe.html");
  });

  const fillIn = (title: string) => {
    cy.get("#title").type(title);
    cy.get("#description").type("A quick dinner");
    cy.get("#prep").type("10");
    cy.get("#cook").type("20");
    cy.get("#servings").type("4");
    cy.get("#ingredients").type("2 eggs");
    cy.get("#instructions").type("Cook the eggs");
  };

  it("saves every field with the private visibility", () => {
    fillIn("Omelette");
    cy.contains("button", "Add Privately").click();

    cy.window().then((win) => {
      expect(savedJson(win, "myRecipes")).to.deep.equal([
        {
          title: "Omelette",
          description: "A quick dinner",
          prep: "10",
          cook: "20",
          servings: "4",
          ingredients: "2 eggs",
          instructions: "Cook the eggs",
          visibility: "private",
        },
      ]);
    });
  });

  it("saves the public visibility when Add Publicly is clicked", () => {
    fillIn("Omelette");
    cy.contains("button", "Add Publicly").click();

    cy.window().then((win) => {
      expect(savedJson(win, "myRecipes")[0].visibility).to.equal("public");
    });
  });

  it("adds to the saved recipes instead of replacing them", () => {
    cy.get("#title").type("First");
    cy.contains("button", "Add Privately").click();
    cy.get("#title").type("Second");
    cy.contains("button", "Add Publicly").click();

    cy.window().then((win) => {
      const titles = savedJson(win, "myRecipes").map(
        (r: {title: string}) => r.title,
      );
      expect(titles).to.deep.equal(["First", "Second"]);
    });
  });

  it("clears the form after a recipe is added", () => {
    fillIn("Omelette");
    cy.contains("button", "Add Privately").click();

    cy.get("#message").should("have.text", "Recipe added privately!");
    ["#title", "#description", "#prep", "#cook", "#servings"].forEach((sel) =>
      cy.get(sel).should("have.value", ""),
    );
    cy.get("#ingredients").should("have.value", "");
    cy.get("#instructions").should("have.value", "");
  });

  it("does not save a recipe without a title", () => {
    cy.contains("button", "Add Privately").click();

    cy.get("#message").should("have.text", "");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("myRecipes")).to.equal(null);
    });
  });

  it("shows a chosen picture and puts the placeholder back after saving", () => {
    cy.get("#pic-input").selectFile(picture(), {force: true});
    cy.get("#pic-box")
      .should("have.css", "background-image")
      .and("include", "data:image/png");
    cy.get("#pic-box").should("not.contain.text", "Add image");

    cy.get("#title").type("With a picture");
    cy.contains("button", "Add Privately").click();
    cy.get("#pic-box")
      .should("have.css", "background-image", "none")
      .and("contain.text", "Add image");
  });

  it("recovers when the saved recipes are corrupt", () => {
    cy.window().then((win) => {
      win.localStorage.setItem("myRecipes", "{not json");
    });
    cy.get("#title").type("Fresh start");
    cy.contains("button", "Add Privately").click();

    cy.get("#message").should("have.text", "Recipe added privately!");
    cy.window().then((win) => {
      expect(savedJson(win, "myRecipes")).to.have.length(1);
    });
  });

  it("says so and keeps the form when the recipe cannot be saved", () => {
    cy.window().then((win) => {
      cy.stub(win.Storage.prototype, "setItem")
        .withArgs("myRecipes")
        .throws(new Error("QuotaExceededError"));
    });
    cy.get("#title").type("Will not save");
    cy.contains("button", "Add Privately").click();

    cy.get("#message").should("have.text", "Could not save the recipe.");
    cy.get("#title").should("have.value", "Will not save");
  });
});

export {};
