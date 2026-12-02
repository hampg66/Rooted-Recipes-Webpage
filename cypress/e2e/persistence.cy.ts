// likes and favourites are kept in localStorage, so they should survive
// reloads and be shared between the home, likes and favourites pages

const asUser = () =>
  cy
    .intercept("GET", "/api/account", {statusCode: 200, body: {role: "User"}})
    .as("account");

const likeBtn = (index: number) =>
  cy.get(".card").eq(index).find('[aria-label="Like recipe"]');
const saveBtn = (index: number) =>
  cy.get(".card").eq(index).find('[aria-label="Save recipe"]');

describe("Likes and favourites persistence", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.login();
  });

  it("keeps a like after the page is reloaded", () => {
    likeBtn(0).click();
    asUser();
    cy.reload();
    cy.wait("@account");
    likeBtn(0).should("have.class", "on");
    likeBtn(1).should("not.have.class", "on");
  });

  it("keeps a saved recipe after the page is reloaded", () => {
    saveBtn(2).click();
    asUser();
    cy.reload();
    cy.wait("@account");
    saveBtn(2).should("have.class", "on");
    saveBtn(0).should("not.have.class", "on");
  });

  it("stores likes and favourites under separate keys", () => {
    likeBtn(0).click();
    saveBtn(1).click();
    cy.window().then((win) => {
      expect(
        JSON.parse(win.localStorage.getItem("likes") ?? "[]"),
      ).to.deep.equal([1]);
      expect(
        JSON.parse(win.localStorage.getItem("favourites") ?? "[]"),
      ).to.deep.equal([2]);
    });
  });

  it("removes the like from storage when it is clicked again", () => {
    likeBtn(0).click();
    likeBtn(0).click();
    cy.window().then((win) => {
      expect(
        JSON.parse(win.localStorage.getItem("likes") ?? "null"),
      ).to.deep.equal([]);
    });
    likeBtn(0).should("not.have.class", "on");
  });

  it("shows a like on the likes page and removes it when unliked there", () => {
    likeBtn(0).click();
    asUser();
    cy.get('.site-nav a[href="likes.html"]').click();
    cy.wait("@account");
    cy.get(".card").should("have.length", 1);
    cy.get("#login-btn").should("have.text", "Logout");

    likeBtn(0).click();
    cy.get(".card").should("have.length", 0);
    cy.get("#no-results").should("be.visible");
  });

  it("shows a saved recipe on the favourites page and removes it when unsaved there", () => {
    saveBtn(0).click();
    asUser();
    cy.get('.site-nav a[href="favourites.html"]').click();
    cy.wait("@account");
    cy.get(".card").should("have.length", 1);
    cy.get("#login-btn").should("have.text", "Logout");

    saveBtn(0).click();
    cy.get(".card").should("have.length", 0);
    cy.get("#no-results").should("be.visible");
  });

  it("filters the likes page with the search box", () => {
    likeBtn(0).click(); // Cheesy Spaghetti
    likeBtn(1).click(); // Crispy Sushi Roll
    asUser();
    cy.get('.site-nav a[href="likes.html"]').click();
    cy.wait("@account");
    cy.get(".card").should("have.length", 2);

    cy.get("#search").type("sushi");
    cy.get(".card").should("have.length", 1);
    cy.get(".card h3").should("have.text", "Crispy Sushi Roll");
  });

  it("goes back to the home page when logging out from the likes page", () => {
    likeBtn(0).click();
    asUser();
    cy.get('.site-nav a[href="likes.html"]').click();
    cy.wait("@account");
    cy.get("#login-btn").should("have.text", "Logout").click();

    cy.wait("@logout");
    cy.location("pathname").should("match", /^\/(index\.html)?$/);
  });
});

describe("Likes and favourites with bad saved data", () => {
  beforeEach(() => {
    cy.stubApi();
  });

  it("starts with nothing liked when the saved likes are corrupt", () => {
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("likes", "{not json");
      },
    });
    cy.wait("@account");
    cy.get(".heart.on").should("have.length", 0);
    cy.get(".card").should("have.length", 7);
  });

  it("starts with nothing saved when the saved favourites are not a list", () => {
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("favourites", '{"a":1}');
      },
    });
    cy.wait("@account");
    cy.get(".bookmark.on").should("have.length", 0);
  });
});

export {};
