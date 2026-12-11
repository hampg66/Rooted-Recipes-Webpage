const recipeTitles = [
  "Cheesy Spaghetti",
  "Crispy Sushi Roll",
  "Chicken Wrap",
  "Chicken Korma",
  "Salmon and Rice",
  "Eclairs",
  "Chickpea Salad",
];

const categoryNames = [
  "Pizza",
  "Pasta",
  "Chicken",
  "Fish",
  "Vegetarian",
  "Vegan",
  "Desserts",
];

const likeBtn = (index: number) =>
  cy.get(".card").eq(index).find('[aria-label="Like recipe"]');
const saveBtn = (index: number) =>
  cy.get(".card").eq(index).find('[aria-label="Save recipe"]');

describe("Recipes and categories", () => {
  beforeEach(() => {
    cy.stubApi();
    cy.visit("/");
    cy.wait("@account");
  });

  describe("rendering", () => {
    it("lists every recipe in order", () => {
      cy.get(".card h3").should(($titles) => {
        expect($titles.toArray().map((el) => el.textContent)).to.deep.equal(
          recipeTitles,
        );
      });
    });

    it("gives each card an image with matching alt text, a like button and a save button", () => {
      cy.get(".card").each(($card, index) => {
        cy.wrap($card)
          .find("img")
          .should("have.attr", "alt", recipeTitles[index]);
        cy.wrap($card).find('[aria-label="Like recipe"]').should("exist");
        cy.wrap($card).find('[aria-label="Save recipe"]').should("exist");
      });
    });

    it("lists every category in order, with matching image alt text", () => {
      cy.get(".category span").should(($labels) => {
        expect($labels.toArray().map((el) => el.textContent)).to.deep.equal(
          categoryNames,
        );
      });
      cy.get(".category").each(($btn) => {
        expect($btn.find("img").attr("alt")).to.eq($btn.find("span").text());
      });
    });

    it("starts with no active category", () => {
      cy.get(".category.active").should("have.length", 0);
    });
  });

  describe("empty categories", () => {
    ["Pizza", "Vegetarian"].forEach((name) => {
      it(`shows the empty message for ${name}, which has no recipes`, () => {
        cy.get(`[data-category="${name}"]`).click();
        cy.get(".card").should("have.length", 0);
        cy.get("#no-results")
          .should("be.visible")
          .and("have.text", "No recipes found.");
      });
    });

    it("hides the empty message again when the category is cleared", () => {
      cy.get('[data-category="Pizza"]').click();
      cy.get("#no-results").should("be.visible");
      cy.get('[data-category="Pizza"]').click();
      cy.get("#no-results").should("not.be.visible");
      cy.get(".card").should("have.length", 7);
    });
  });

  describe("search and category together", () => {
    it("keeps the search term when the category changes", () => {
      cy.get("#search").type("sushi");
      cy.get('[data-category="Fish"]').click();
      cy.get(".card").should("have.length", 1);
      cy.get('[data-category="Fish"]').click();
      cy.get(".card").should("have.length", 1);
      cy.get(".card h3").should("have.text", "Crispy Sushi Roll");
    });

    it("shows the empty message when the search and category do not overlap", () => {
      cy.get("#search").type("sushi");
      cy.get('[data-category="Pasta"]').click();
      cy.get(".card").should("have.length", 0);
      cy.get("#no-results").should("be.visible");
    });
  });

  describe("as a guest", () => {
    it("asks to log in when saving, and does not mark the recipe as saved", () => {
      saveBtn(0).click();
      cy.get("#login-modal").should("be.visible");
      saveBtn(0).should("not.have.class", "on");
    });

    it("does not mark the recipe as liked after being asked to log in", () => {
      likeBtn(0).click();
      cy.get("#login-modal").should("be.visible");
      likeBtn(0).should("not.have.class", "on");
    });
  });

  describe("when logged in", () => {
    beforeEach(() => {
      cy.login();
    });

    it("does not open the login modal when liking or saving", () => {
      likeBtn(0).click();
      saveBtn(0).click();
      cy.get("#login-modal").should("not.be.visible");
    });

    it("keeps like and save independent of each other", () => {
      likeBtn(0).click();
      likeBtn(0).should("have.class", "on");
      saveBtn(0).should("not.have.class", "on");
    });

    it("keeps likes on one recipe from affecting the others", () => {
      likeBtn(0).click();
      likeBtn(1).should("not.have.class", "on");
      saveBtn(1).should("not.have.class", "on");
    });

    it("keeps a saved recipe when the list is filtered and then cleared", () => {
      saveBtn(4).click();
      cy.get("#search").type("salmon");
      cy.get(".card").should("have.length", 1);
      cy.get("#search").clear();
      saveBtn(4).should("have.class", "on");
    });

    it("keeps likes when the category changes", () => {
      likeBtn(1).click();
      cy.get('[data-category="Fish"]').click();
      cy.get(".card")
        .first()
        .find('[aria-label="Like recipe"]')
        .should("have.class", "on");
    });
  });

  // The card click is a placeholder for the recipe detail page
  // (TODO in main.js), so this only checks the current behaviour.
  describe("opening a recipe", () => {
    it("opens the recipe page when the card is clicked", () => {
      cy.get(".card h3").first().click();
      cy.location("pathname").should("match", /\/recipe(\.html)?$/);
      cy.location("search").should("eq", "?id=66b00000000000000000000c");
      cy.get("#recipe-name").should("have.text", "Cheesy Spaghetti");
    });

    it("does not open the recipe when like or save is clicked", () => {
      cy.login();
      likeBtn(0).click();
      saveBtn(0).click();
      cy.location("pathname").should("eq", "/");
    });
  });

  describe("broken image handling", () => {
    it("hides an image that fails to load", () => {
      cy.window().then((win) => {
        const img = win.document.createElement("img");
        img.id = "probe-img";
        win.document.body.append(img);
        img.dispatchEvent(new win.Event("error"));
      });
      cy.get("#probe-img").should("have.css", "visibility", "hidden");
    });

    it("leaves other elements alone when they fire an error event", () => {
      cy.window().then((win) => {
        const div = win.document.createElement("div");
        div.id = "probe-div";
        div.textContent = "probe";
        win.document.body.append(div);
        div.dispatchEvent(new win.Event("error"));
      });
      cy.get("#probe-div").should("have.css", "visibility", "visible");
    });
  });
});
