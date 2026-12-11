// the add recipe form saving through the API

const addPublicly = () => cy.contains("button", "Add Publicly").click();

describe("Adding a recipe", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    cy.visit("/add-recipe.html");
  });

  it("sends everything in the form to the API", () => {
    cy.get("#title").type("Beans on Toast");
    cy.get("#description").type("Quick lunch");
    cy.get("#category").select("Vegetarian");
    cy.get("#prep").type("2");
    cy.get("#cook").type("5");
    cy.get("#servings").type("1");
    cy.get("#ingredients").type("1 tin beans{enter}{enter}2 slices bread");
    cy.get("#instructions").type("Toast the bread{enter}Add the beans");
    cy.contains("button", "Add Privately").click();

    cy.wait("@createRecipe")
      .its("request.body")
      .should("deep.equal", {
        title: "Beans on Toast",
        description: "Quick lunch",
        category: "Vegetarian",
        privacy: "private",
        prep_time_minutes: 2,
        cook_time_minutes: 5,
        servings: 1,
        ingredients: [{name: "1 tin beans"}, {name: "2 slices bread"}],
        steps: [
          {instruction: "Toast the bread"},
          {instruction: "Add the beans"},
        ],
      });
    cy.get("#message").should("have.text", "Recipe added privately!");
    cy.get("#title").should("have.value", "");
  });

  it("fills in defaults when only the title is given", () => {
    cy.get("#title").type("Toast");
    addPublicly();
    cy.wait("@createRecipe").its("request.body").should("deep.include", {
      privacy: "public",
      category: null,
      prep_time_minutes: 0,
      servings: 1,
      ingredients: [],
    });
  });

  it("shows the error and keeps the form when saving fails", () => {
    cy.intercept("POST", "/api/recipes", {
      statusCode: 400,
      body: {error: "Some recipe details are invalid."},
    });
    cy.get("#title").type("Toast");
    addPublicly();
    cy.get("#message").should("have.text", "Some recipe details are invalid.");
    cy.get("#title").should("have.value", "Toast");
    cy.contains("button", "Add Publicly").should("be.enabled");
  });

  it("asks the user to log in again when the session has expired", () => {
    cy.intercept("POST", "/api/recipes", {statusCode: 401, body: {}});
    cy.get("#title").type("Toast");
    addPublicly();
    cy.get("#message").should("contain.text", "log in again");
  });

  it("says so when the server can't be reached", () => {
    cy.intercept("POST", "/api/recipes", {forceNetworkError: true});
    cy.get("#title").type("Toast");
    addPublicly();
    cy.get("#message").should("contain.text", "Could not reach the server");
  });

  it("only saves once when the button is clicked twice", () => {
    cy.intercept("POST", "/api/recipes", {
      statusCode: 201,
      body: {},
      delay: 500,
    }).as("slowCreate");
    cy.get("#title").type("Toast");
    addPublicly();
    cy.contains("button", "Add Publicly").should("be.disabled");
    cy.contains("button", "Add Privately").should("be.disabled");
    cy.wait("@slowCreate");
    cy.get("@slowCreate.all").should("have.length", 1);
  });
});

describe("Private recipes", () => {
  it("appear for their owner after logging in, and go again on logout", () => {
    let loggedIn = false;
    cy.stubApi();
    cy.intercept("POST", "/api/login", (req) => {
      loggedIn = true;
      req.reply({statusCode: 200, body: {role: "User"}});
    }).as("loginRequest");
    cy.intercept("POST", "/api/logout", (req) => {
      loggedIn = false;
      req.reply({statusCode: 204});
    });
    cy.intercept("GET", "/api/recipes", (req) =>
      req.reply({
        body: loggedIn
          ? [
              {
                id: "65f000000000000000000002",
                title: "Secret",
                privacy: "private",
              },
            ]
          : [],
      }),
    );

    cy.visit("/");
    cy.get("#no-results").should("be.visible");
    cy.login();
    cy.get(".card h3").first().should("have.text", "🔒 Secret");
    cy.get("#login-btn").click();
    cy.get("#no-results").should("be.visible");
    cy.contains("Secret").should("not.exist");
  });
});
