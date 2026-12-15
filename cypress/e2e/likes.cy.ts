// checks likes and favourites are saved to the account

const first = "66b00000000000000000000c"; // Cheesy Spaghetti test

const asUser = () =>
  cy.intercept("GET", "/api/account", {body: {role: "User"}}).as("account");
const likeBtn = () =>
  cy.get(".card").first().find('[aria-label="Like recipe"]');
const saveBtn = () =>
  cy.get(".card").first().find('[aria-label="Save recipe"]');

beforeEach(() => {
  cy.stubApi();
});

describe("Saving likes and favourites", () => {
  it("sends a like and an unlike to the server", () => {
    asUser();
    cy.visit("/");
    cy.wait("@saved");
    likeBtn().click();
    cy.wait("@like").then(({request}) => {
      expect(request.method).to.eq("PUT");
      expect(request.url).to.contain(`/api/recipes/${first}/like`);
    });
    likeBtn().click();
    cy.wait("@like").its("request.method").should("eq", "DELETE");
    likeBtn().should("not.have.class", "on");
  });

  it("sends a favourite to the server", () => {
    asUser();
    cy.visit("/");
    cy.wait("@saved");
    saveBtn().click();
    cy.wait("@favourite").its("request.method").should("eq", "PUT");
  });

  it("shows the account's likes on a browser that hasn't been used before", () => {
    cy.intercept("GET", "/api/saved", {body: {likes: [first], favourites: []}});
    asUser();
    cy.visit("/");
    likeBtn().should("have.class", "on");
    saveBtn().should("not.have.class", "on");
  });

  it("doesn't keep likes in the browser, and clears old ones", () => {
    asUser();
    cy.visit("/", {
      onBeforeLoad: (win) => win.localStorage.setItem("likes", '["old"]'),
    });
    likeBtn().click();
    cy.wait("@like");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("likes")).to.eq(null);
    });
  });

  it("doesn't show one person's likes to the next person to log in", () => {
    asUser();
    cy.visit("/");
    likeBtn().click();
    cy.wait("@like");
    cy.get("#login-btn").click();
    likeBtn().should("not.have.class", "on");

    cy.intercept("GET", "/api/saved", {body: {likes: [], favourites: []}}).as(
      "nextPerson",
    );
    cy.login();
    cy.wait("@nextPerson");
    likeBtn().should("not.have.class", "on");
  });

  it("doesn't ask for a guest's likes", () => {
    cy.visit("/");
    cy.wait("@recipes");
    cy.get(".card").should("have.length", 7);
    cy.get("@saved.all").should("have.length", 0);
  });

  it("removes a recipe from the likes page when it's unliked", () => {
    cy.intercept("GET", "/api/saved", {body: {likes: [first], favourites: []}});
    asUser();
    cy.visit("/likes.html");
    likeBtn().click();
    cy.get(".card").should("not.exist");
    cy.get("#no-results").should("be.visible");
  });
});

describe("When something goes wrong", () => {
  it("undoes a like that couldn't be saved", () => {
    cy.intercept("/api/recipes/*/like", {statusCode: 500, body: {}});
    const alert = cy.stub().as("alert");
    cy.on("window:alert", alert);
    asUser();
    cy.visit("/");
    likeBtn().click();
    cy.get("@alert").should("have.been.calledOnce");
    likeBtn().should("not.have.class", "on");
  });

  it("asks them to log in again if their session has ended", () => {
    cy.intercept("/api/recipes/*/like", {statusCode: 401, body: {}});
    asUser();
    cy.visit("/");
    likeBtn().click();
    cy.get("#login-modal").should("be.visible");
    likeBtn().should("not.have.class", "on");
  });

  it("says so when the likes can't be loaded", () => {
    cy.intercept("GET", "/api/saved", {statusCode: 503, body: {}});
    asUser();
    cy.visit("/likes.html");
    cy.get("#no-results").should("contain.text", "Could not load your recipes");
  });
});

export {};
