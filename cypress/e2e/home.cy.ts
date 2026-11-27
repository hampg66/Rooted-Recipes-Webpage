describe("Rooted Recipes home page", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.wait("@account");
  });

  describe("on load", () => {
    it("shows the page title, welcome banner, categories and recipes", () => {
      cy.title().should("eq", "Rooted Recipes");
      cy.get("h1").should("contain.text", "WELCOME");
      cy.get(".category").should("have.length", 7);
      cy.get(".card").should("have.length", 7);
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("search", () => {
    it("filters recipes by title", () => {
      cy.get("#search").type("spaghetti");
      cy.get(".card").should("have.length", 1);
      cy.get(".card h3").should("have.text", "Cheesy Spaghetti");
    });

    it("shows a message when nothing matches, and hides it again after clearing", () => {
      cy.get("#search").type("zzzz");
      cy.get(".card").should("have.length", 0);
      cy.get("#no-results").should("be.visible");

      cy.get("#search").clear();
      cy.get(".card").should("have.length", 7);
      cy.get("#no-results").should("not.be.visible");
    });
  });

  describe("category filter", () => {
    it("filters by category and clears when clicked again", () => {
      cy.get('[data-category="Fish"]').click();
      cy.get('[data-category="Fish"]').should("have.class", "active");
      cy.get(".card").should("have.length", 2);

      cy.get('[data-category="Fish"]').click();
      cy.get(".card").should("have.length", 7);
    });

    it("combines with the search box", () => {
      cy.get('[data-category="Fish"]').click();
      cy.get("#search").type("salmon");
      cy.get(".card").should("have.length", 1);
      cy.get(".card h3").should("have.text", "Salmon and Rice");
    });
  });

  describe("as a guest", () => {
    it("asks to log in when liking or saving", () => {
      cy.get("#login-modal").should("not.be.visible");
      cy.get(".card").first().find('[aria-label="Like recipe"]').click();
      cy.get("#login-modal").should("be.visible");
    });

    it("closes the modal with the close button", () => {
      cy.get("#login-btn").click();
      cy.get("#login-modal").should("be.visible");
      cy.get("#login-modal .modal-close").click();
      cy.get("#login-modal").should("not.be.visible");
    });
  });

  describe("when logged in", () => {
    beforeEach(() => {
      cy.login();
    });

    it("switches the button to Logout and closes the modal", () => {
      cy.get("#login-btn").should("have.text", "Logout");
      cy.get("#login-modal").should("not.be.visible");
    });

    it("toggles like and save on a recipe", () => {
      const card = () => cy.get(".card").first();

      card().find('[aria-label="Like recipe"]').click();
      card().find('[aria-label="Like recipe"]').should("have.class", "on");
      card().find('[aria-label="Like recipe"]').click();
      card().find('[aria-label="Like recipe"]').should("not.have.class", "on");

      card().find('[aria-label="Save recipe"]').click();
      card().find('[aria-label="Save recipe"]').should("have.class", "on");
    });

    it("asks to log in again after logging out", () => {
      cy.get("#login-btn").click();
      cy.get("#login-btn").should("have.text", "Login");
      cy.get(".card").first().find('[aria-label="Like recipe"]').click();
      cy.get("#login-modal").should("be.visible");
    });
  });
});
