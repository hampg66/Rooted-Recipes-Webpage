// the add recipe form saving through the API

const addPublicly = () => cy.contains("button", "Add Publicly").click();

describe("Adding a recipe", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    cy.visit("/add-recipe.html");
  });

  it("sends everything in the form to the API", () => {
    cy.get("#title").type("Chickpea and Spinach Curry");
    cy.get("#description").type(
      "A comforting vegetarian curry with warming spices.",
    );
    cy.get("#category").select("Vegetarian");
    cy.get("#prep").type("15");
    cy.get("#cook").type("25");
    cy.get("#servings").type("3");
    cy.get("#ingredients").type(
      "1 400g tin Chickpeas{enter}{enter}100 g Spinach",
    );
    cy.get("#instructions").type(
      "Drain and rinse the chickpeas.{enter}Simmer for 15 minutes and stir in the spinach until wilted.",
    );
    cy.contains("button", "Add Privately").click();

    cy.wait("@createRecipe")
      .its("request.body")
      .should("deep.equal", {
        title: "Chickpea and Spinach Curry",
        description: "A comforting vegetarian curry with warming spices.",
        category: "Vegetarian",
        privacy: "private",
        prep_time_minutes: 15,
        cook_time_minutes: 25,
        servings: 3,
        ingredients: [{name: "1 400g tin Chickpeas"}, {name: "100 g Spinach"}],
        steps: [
          {instruction: "Drain and rinse the chickpeas."},
          {
            instruction:
              "Simmer for 15 minutes and stir in the spinach until wilted.",
          },
        ],
      });
    cy.get("#message").should("have.text", "Recipe added privately!");
    cy.get("#title").should("have.value", "");
  });

  it("fills in defaults when only the title is given", () => {
    cy.get("#title").type("Eclairs");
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
    cy.get("#title").type("Eclairs");
    addPublicly();
    cy.get("#message").should("have.text", "Some recipe details are invalid.");
    cy.get("#title").should("have.value", "Eclairs");
    cy.contains("button", "Add Publicly").should("be.enabled");
  });

  it("asks the user to log in again when the session has expired", () => {
    cy.intercept("POST", "/api/recipes", {statusCode: 401, body: {}});
    cy.get("#title").type("Eclairs");
    addPublicly();
    cy.get("#message").should("contain.text", "log in again");
  });

  it("says so when the server can't be reached", () => {
    cy.intercept("POST", "/api/recipes", {forceNetworkError: true});
    cy.get("#title").type("Eclairs");
    addPublicly();
    cy.get("#message").should("contain.text", "Could not reach the server");
  });

  it("only saves once when the button is clicked twice", () => {
    cy.intercept("POST", "/api/recipes", {
      statusCode: 201,
      body: {},
      delay: 500,
    }).as("slowCreate");
    cy.get("#title").type("Eclairs");
    addPublicly();
    cy.contains("button", "Add Publicly").should("be.disabled");
    cy.contains("button", "Add Privately").should("be.disabled");
    cy.wait("@slowCreate");
    cy.get("@slowCreate.all").should("have.length", 1);
  });
});

describe("Adding a picture", () => {
  const photo = "src/images/pasta.jpg";
  const picture =
    "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794566827/pexels-shameel-mukkath-3421394-11161425.jpg";
  const choosePicture = (file: Cypress.FileReference = photo) =>
    cy.get("#pic-input").selectFile(file, {force: true});

  beforeEach(() => {
    cy.stubApi();
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    cy.visit("/add-recipe.html");
    cy.get("#title").type("Cheesy Spaghetti");
  });

  it("uploads it and saves its address with the recipe", () => {
    choosePicture();
    cy.get("#pic-box").should("have.text", "");
    addPublicly();
    cy.wait("@upload");
    cy.wait("@createRecipe")
      .its("request.body.thumbnail_url")
      .should("eq", picture);
    cy.get("#message").should("have.text", "Recipe added publicly!");
    cy.get("#pic-box").should("have.text", "Add image");
  });

  it("is optional", () => {
    addPublicly();
    cy.wait("@createRecipe")
      .its("request.body")
      .should("not.have.property", "thumbnail_url");
    cy.get("@upload.all").should("have.length", 0);
  });

  it("is only used for one recipe", () => {
    choosePicture();
    addPublicly();
    cy.wait("@createRecipe");
    cy.get("#message").should("have.text", "Recipe added publicly!");
    cy.get("#title").type("Eclairs");
    addPublicly();
    cy.wait("@createRecipe")
      .its("request.body")
      .should("not.have.property", "thumbnail_url");
  });

  it("does not save the recipe if the upload fails", () => {
    cy.intercept("POST", "https://api.cloudinary.com/**", {
      forceNetworkError: true,
    });
    choosePicture();
    addPublicly();
    cy.get("#message").should("contain.text", "Could not upload the picture");
    cy.get("#title").should("have.value", "Cheesy Spaghetti");
    cy.get("@createRecipe.all").should("have.length", 0);
  });

  it("isn't uploaded twice if saving has to be retried", () => {
    cy.intercept("POST", "/api/recipes", {statusCode: 500, body: {}}).as(
      "fail",
    );
    choosePicture();
    addPublicly();
    cy.wait("@fail");
    cy.contains("button", "Add Publicly").should("be.enabled");
    addPublicly();
    cy.wait("@fail").its("request.body.thumbnail_url").should("eq", picture);
    cy.get("@upload.all").should("have.length", 1);
  });

  it("must be a picture under 5 MB", () => {
    choosePicture({
      contents: Cypress.Buffer.from("not a picture"),
      fileName: "notes.txt",
      mimeType: "text/plain",
    });
    addPublicly();
    cy.get("#message").should("contain.text", "JPG, PNG or WebP");
    choosePicture({
      contents: Cypress.Buffer.alloc(5 * 1024 * 1024 + 1),
      fileName: "big.jpg",
      mimeType: "image/jpeg",
    });
    addPublicly();
    cy.get("#message").should("contain.text", "smaller than 5 MB");
    cy.get("@upload.all").should("have.length", 0);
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
                id: "66b000000000000000000004",
                title: "Classic Banana Bread",
                privacy: "private",
              },
            ]
          : [],
      }),
    );

    cy.visit("/");
    cy.get("#no-results").should("be.visible");
    cy.login();
    cy.get(".card h3").first().should("have.text", "🔒 Classic Banana Bread");
    cy.get("#login-btn").click();
    cy.get("#no-results").should("be.visible");
    cy.contains("Classic Banana Bread").should("not.exist");
  });
});
