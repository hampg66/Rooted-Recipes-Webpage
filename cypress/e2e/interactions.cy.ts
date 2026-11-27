describe("Rooted Recipes interactions", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.wait("@account");
  });

  describe("search", () => {
    it("is case-insensitive and matches part of a title", () => {
      cy.get("#search").type("CHICKEN");
      cy.get(".card").should("have.length", 2);
    });
  });

  describe("category filter", () => {
    it("only ever has one active category", () => {
      cy.get('[data-category="Fish"]').click();
      cy.get('[data-category="Pasta"]').click();
      cy.get(".category.active")
        .should("have.length", 1)
        .and("have.attr", "data-category", "Pasta");
    });
  });

  describe("login modal", () => {
    it("closes when the backdrop is clicked", () => {
      cy.get("#login-btn").click();
      cy.get("#login-modal").click("topLeft");
      cy.get("#login-modal").should("not.be.visible");
    });

    it("clears the form when it is closed", () => {
      cy.get("#login-btn").click();
      cy.get("#login-form input[name=identifier]").type("someone");
      cy.get("#login-modal .modal-close").click();
      cy.get("#login-btn").click();
      cy.get("#login-form input[name=identifier]").should("have.value", "");
    });

    it("does not log in when the fields are empty", () => {
      cy.get("#login-btn").click();
      cy.get("#login-form button[type=submit]").click();
      cy.get("#login-form input[name=identifier]").should("match", ":invalid");
      cy.get("#login-form input[name=password]").should("match", ":invalid");
      cy.get("@loginRequest.all").should("have.length", 0);
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("recipe cards", () => {
    it("does not ask a guest to log in when the card itself is clicked", () => {
      cy.get(".card h3").first().click();
      cy.location("pathname").should("match", /\/recipe(\.html)?$/);
      cy.get("#login-modal").should("not.exist");
    });

    it("keeps a like when the list is filtered and then cleared", () => {
      cy.login();
      cy.get(".card").first().find('[aria-label="Like recipe"]').click();
      cy.get("#search").type("salmon");
      cy.get(".card").should("have.length", 1);
      cy.get("#search").clear();
      cy.get(".card")
        .first()
        .find('[aria-label="Like recipe"]')
        .should("have.class", "on");
    });
  });

  describe("accessibility and layout", () => {
    it("gives every recipe and category image alt text", () => {
      cy.get(".card img, .category img").each(($img) => {
        expect($img.attr("alt")).to.not.be.empty;
      });
    });

    it("labels the search box and the login error for assistive tech", () => {
      cy.get("#search").should("have.attr", "aria-label", "Search recipes");
      cy.get("#login-error").should("have.attr", "role", "alert");
      cy.get("#signup-error").should("have.attr", "role", "alert");
    });

    it("does not scroll sideways on a phone-sized screen", () => {
      cy.viewport("iphone-6");
      cy.document().then((doc) => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(
          doc.documentElement.clientWidth,
        );
      });
    });
  });
});
