describe("Authentication edge cases (API stubbed)", () => {
  const openSignup = () => {
    cy.get("#login-btn").click();
    cy.get("#create-account").click();
  };

  const fillSignup = (
    username: string,
    email: string,
    password: string,
    confirm: string,
  ) => {
    cy.get("#signup-form input[name=username]").type(username);
    cy.get("#signup-form input[name=email]").type(email);
    cy.get("#signup-form input[name=password]").type(password);
    cy.get("#signup-form input[name=confirm]").type(confirm);
    cy.get("#signup-form button[type=submit]").click();
  };

  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.wait("@account");
  });

  describe("session", () => {
    it("stays logged out when the account check returns a server error", () => {
      cy.intercept("GET", "/api/account", {statusCode: 500, body: {}});
      cy.visit("/");
      cy.get("#login-btn").should("have.text", "Login");
    });

    it("stays logged out when the account check returns a Guest", () => {
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("login", () => {
    it("shows the server's own message for errors other than 401", () => {
      cy.intercept("POST", "/api/login", {
        statusCode: 400,
        body: {error: "Username or email and password are required."},
      });
      cy.get("#login-btn").click();
      cy.get("#login-form input[name=identifier]").type("tester");
      cy.get("#login-form input[name=password]").type("pass123");
      cy.get("#login-form button[type=submit]").click();
      cy.get("#login-error").should(
        "have.text",
        "Username or email and password are required.",
      );
    });

    it("masks the password field", () => {
      cy.get("#login-btn").click();
      cy.get("#login-form input[name=password]").should(
        "have.attr",
        "type",
        "password",
      );
    });
  });

  describe("logout", () => {
    it("still returns to the guest state if the logout request fails", () => {
      cy.login();
      cy.intercept("POST", "/api/logout", {forceNetworkError: true});
      cy.get("#login-btn").click();
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("sign-up form", () => {
    it("closes when the backdrop is clicked", () => {
      openSignup();
      cy.get("#signup-modal").click("topLeft");
      cy.get("#signup-modal").should("not.be.visible");
    });

    it("clears the form and any error when closed and reopened", () => {
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "different");
      cy.get("#signup-error").should("be.visible");
      cy.get("#signup-modal .modal-close").click();
      openSignup();
      cy.get("#signup-form input[name=username]").should("have.value", "");
      cy.get("#signup-error").should("not.be.visible");
    });

    it("masks both password fields", () => {
      openSignup();
      cy.get("#signup-form input[name=password]").should(
        "have.attr",
        "type",
        "password",
      );
      cy.get("#signup-form input[name=confirm]").should(
        "have.attr",
        "type",
        "password",
      );
    });

    it("requires every field before submitting", () => {
      openSignup();
      cy.get("#signup-form button[type=submit]").click();
      ["username", "email", "password", "confirm"].forEach((name) => {
        cy.get(`#signup-form input[name=${name}]`).should("match", ":invalid");
      });
      cy.get("@createUser.all").should("have.length", 0);
    });

    it("rejects an email address without an @ in the browser", () => {
      openSignup();
      fillSignup("newuser", "not-an-email", "pass123", "pass123");
      cy.get("#signup-form input[name=email]").should("match", ":invalid");
      cy.get("@createUser.all").should("have.length", 0);
    });

    it("shows the server's own message for errors other than 409", () => {
      cy.intercept("POST", "/api/users", {
        statusCode: 400,
        body: {error: "Username, email, and password are required."},
      });
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "pass123");
      cy.get("#signup-error").should(
        "have.text",
        "Username, email, and password are required.",
      );
    });

    it("shows a generic message when the server fails without details", () => {
      cy.intercept("POST", "/api/users", {statusCode: 500, body: {}});
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "pass123");
      cy.get("#signup-error").should(
        "have.text",
        "Could not create the account.",
      );
    });

    it("shows a message when the server cannot be reached", () => {
      cy.intercept("POST", "/api/users", {forceNetworkError: true});
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "pass123");
      cy.get("#signup-error").should(
        "have.text",
        "Could not reach the server. Please try again later.",
      );
      cy.get("#signup-modal").should("be.visible");
    });
  });
});
