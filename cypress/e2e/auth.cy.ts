beforeEach(() => {
  cy.stubApi();
  cy.visit("/");
  cy.wait("@account");
});

describe("Authentication (API stubbed)", () => {
  const submitLogin = (identifier: string, password: string) => {
    cy.get("#login-btn").click();
    cy.get("#login-form input[name=identifier]").type(identifier);
    cy.get("#login-form input[name=password]").type(password);
    cy.get("#login-form button[type=submit]").click();
  };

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
    it("restores a logged-in session on page load", () => {
      cy.intercept("GET", "/api/account", {
        statusCode: 200,
        body: {id: 1, username: "tester", role: "User"},
      }).as("userAccount");
      cy.visit("/");
      cy.wait("@userAccount");
      cy.get("#login-btn").should("have.text", "Logout");
    });

    it("stays logged out if the account check fails", () => {
      cy.intercept("GET", "/api/account", {forceNetworkError: true});
      cy.visit("/");
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("login", () => {
    it("sends the identifier and password to the API", () => {
      cy.login("tester@example.com", "pass123");
      cy.get("@loginRequest").its("request.body").should("deep.equal", {
        identifier: "tester@example.com",
        password: "pass123",
      });
      cy.get("#login-modal").should("not.be.visible");
    });

    it("shows an error and stays open when the credentials are wrong", () => {
      cy.intercept("POST", "/api/login", {
        statusCode: 401,
        body: {error: "Invalid credentials."},
      }).as("badLogin");
      submitLogin("tester", "wrong");
      cy.wait("@badLogin");
      cy.get("#login-error")
        .should("be.visible")
        .and("have.text", "Incorrect username/email or password.");
      cy.get("#login-modal").should("be.visible");
      cy.get("#login-btn").should("have.text", "Login");
    });

    it("shows a generic message when the server fails", () => {
      cy.intercept("POST", "/api/login", {statusCode: 500, body: {}});
      submitLogin("tester", "pass123");
      cy.get("#login-error").should(
        "have.text",
        "Login failed. Please try again.",
      );
    });

    it("shows a message when the server cannot be reached", () => {
      cy.intercept("POST", "/api/login", {forceNetworkError: true});
      submitLogin("tester", "pass123");
      cy.get("#login-error").should(
        "have.text",
        "Could not reach the server. Please try again later.",
      );
    });

    it("clears the error when the modal is closed and reopened", () => {
      cy.intercept("POST", "/api/login", {statusCode: 401, body: {}});
      submitLogin("tester", "wrong");
      cy.get("#login-error").should("be.visible");
      cy.get("#login-modal .modal-close").click();
      cy.get("#login-btn").click();
      cy.get("#login-error").should("not.be.visible");
    });
  });

  describe("logout", () => {
    it("calls the logout endpoint and returns to the guest state", () => {
      cy.login();
      cy.get("#login-btn").click();
      cy.wait("@logout");
      cy.get("#login-btn").should("have.text", "Login");
    });
  });

  describe("sign-up", () => {
    it("opens the sign-up modal and closes the login modal", () => {
      openSignup();
      cy.get("#signup-modal").should("be.visible");
      cy.get("#login-modal").should("not.be.visible");
    });

    it("returns to login with Back to login", () => {
      openSignup();
      cy.get("#back-to-login").click();
      cy.get("#login-modal").should("be.visible");
      cy.get("#signup-modal").should("not.be.visible");
    });

    it("closes with the close button", () => {
      openSignup();
      cy.get("#signup-modal .modal-close").click();
      cy.get("#signup-modal").should("not.be.visible");
    });

    it("rejects mismatched passwords without calling the API", () => {
      cy.intercept("POST", "/api/users", {statusCode: 201, body: {}}).as(
        "createUser",
      );
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "different");
      cy.get("#signup-error")
        .should("be.visible")
        .and("have.text", "Passwords do not match.");
      cy.get("@createUser.all").should("have.length", 0);
    });

    it("creates the account, logs in and closes the modal", () => {
      cy.intercept("POST", "/api/users", {
        statusCode: 201,
        body: {id: 2, username: "newuser", role: "User"},
      }).as("createUser");
      cy.intercept("POST", "/api/login", {
        statusCode: 200,
        body: {id: 2, username: "newuser", role: "User"},
      }).as("loginRequest");

      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "pass123");

      cy.wait("@createUser").its("request.body").should("deep.equal", {
        username: "newuser",
        email: "new@example.com",
        password: "pass123",
      });
      cy.wait("@loginRequest")
        .its("request.body.identifier")
        .should("eq", "newuser");
      cy.get("#signup-modal").should("not.be.visible");
      cy.get("#login-btn").should("have.text", "Logout");
    });

    it("explains when the username or email is already in use", () => {
      cy.intercept("POST", "/api/users", {
        statusCode: 409,
        body: {error: "Username and email must be unique."},
      });
      openSignup();
      fillSignup("taken", "taken@example.com", "pass123", "pass123");
      cy.get("#signup-error").should(
        "have.text",
        "That username or email is already in use.",
      );
      cy.get("#signup-modal").should("be.visible");
    });

    it("reports when the account was created but automatic login failed", () => {
      cy.intercept("POST", "/api/users", {statusCode: 201, body: {}});
      cy.intercept("POST", "/api/login", {statusCode: 401, body: {}});
      openSignup();
      fillSignup("newuser", "new@example.com", "pass123", "pass123");
      cy.get("#signup-error").should(
        "have.text",
        "Account created, but automatic login failed. Incorrect username/email or password.",
      );
    });
  });
});
