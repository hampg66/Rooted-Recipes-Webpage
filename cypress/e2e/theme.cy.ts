const LIGHT_BG = "rgb(255, 247, 221)"; // --cream
const DARK_BG = "rgb(28, 31, 26)"; // --cream in [data-theme="dark"]

describe("Theme toggle", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.wait("@account");
  });

  it("starts in light mode with the moon button", () => {
    cy.get("html").should("not.have.attr", "data-theme");
    cy.get("#theme-btn")
      .should("contain.text", "🌙")
      .and("have.attr", "aria-label", "Switch to dark mode");
    cy.get("body").should("have.css", "background-color", LIGHT_BG);
  });

  it("switches to dark mode and updates the button", () => {
    cy.get("#theme-btn").click();
    cy.get("html").should("have.attr", "data-theme", "dark");
    cy.get("#theme-btn")
      .should("contain.text", "☀")
      .and("have.attr", "aria-label", "Switch to light mode");
    cy.get("body").should("have.css", "background-color", DARK_BG);
  });

  it("switches back to light mode", () => {
    cy.get("#theme-btn").click();
    cy.get("#theme-btn").click();
    cy.get("html").should("not.have.attr", "data-theme");
    cy.get("#theme-btn").should("contain.text", "🌙");
    cy.get("body").should("have.css", "background-color", LIGHT_BG);
  });

  it("saves the choice in localStorage", () => {
    cy.get("#theme-btn").click();
    cy.window()
      .its("localStorage")
      .invoke("getItem", "theme")
      .should("eq", "dark");
    cy.get("#theme-btn").click();
    cy.window()
      .its("localStorage")
      .invoke("getItem", "theme")
      .should("eq", "light");
  });

  it("remembers dark mode after a reload", () => {
    cy.get("#theme-btn").click();
    cy.reload();
    cy.get("html").should("have.attr", "data-theme", "dark");
    cy.get("#theme-btn").should("contain.text", "☀");
  });

  it("remembers light mode after switching back and reloading", () => {
    cy.get("#theme-btn").click();
    cy.get("#theme-btn").click();
    cy.reload();
    cy.get("html").should("not.have.attr", "data-theme");
  });

  it("applies a saved dark preference on first load", () => {
    cy.visit("/", {
      onBeforeLoad(win) {
        win.localStorage.setItem("theme", "dark");
      },
    });
    cy.get("html").should("have.attr", "data-theme", "dark");
    cy.get("#theme-btn").should("contain.text", "☀");
  });

  it("still switches theme when storage is blocked", () => {
    cy.visit("/", {
      onBeforeLoad(win) {
        cy.stub(win.Storage.prototype, "setItem").throws(new Error("blocked"));
      },
    });
    cy.get("#theme-btn").click();
    cy.get("html").should("have.attr", "data-theme", "dark");
  });
});
