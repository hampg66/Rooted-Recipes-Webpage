// checks the pages don't flicker or move around while they load

const asUser = () =>
  cy.intercept("GET", "/api/account", {body: {role: "User"}}).as("account");

const rememberLogin = {
  onBeforeLoad: (win: Cypress.AUTWindow) =>
    win.localStorage.setItem("loggedIn", "true"),
};

const searchIsCentred = () =>
  cy.get("#search").should(($search) => {
    const box = $search[0].getBoundingClientRect();
    const header = $search.closest(".site-header")[0].getBoundingClientRect();
    const searchMiddle = box.left + box.width / 2;
    const headerMiddle = header.left + header.width / 2;
    expect(Math.abs(searchMiddle - headerMiddle)).to.be.lessThan(2);
  });

beforeEach(() => {
  cy.stubApi();
});

describe("Search bar", () => {
  [1920, 1366, 1251, 1200, 1151, 1024, 768, 375].forEach((width) => {
    it(`is centred at ${width} pixels, logged in or out`, () => {
      cy.viewport(width, 800);
      cy.visit("/");
      cy.wait("@account");
      searchIsCentred();

      asUser();
      cy.visit("/");
      cy.get("#login-btn").should("have.text", "Logout");
      searchIsCentred();
      cy.document().then((doc) => {
        expect(doc.documentElement.scrollWidth).to.be.at.most(
          doc.documentElement.clientWidth,
        );
      });
    });
  });
});

describe("While a page loads", () => {
  it("shows the account links straight away to a returning user", () => {
    cy.intercept("GET", "/api/account", {
      body: {role: "User"},
      delay: 3000,
    }).as("slowAccount");
    cy.visit("/", rememberLogin);
    cy.get('.site-nav a[href="likes.html"]', {timeout: 1000}).should(
      "be.visible",
    );
    cy.get("#login-btn", {timeout: 1000}).should("have.text", "Logout");
    cy.wait("@slowAccount");
    cy.get("#login-btn").should("have.text", "Logout");
  });

  it("goes back to a guest if the session has ended", () => {
    cy.visit("/", rememberLogin);
    cy.wait("@account");
    cy.get("#login-btn").should("have.text", "Login");
    cy.get(".logged-in-only").should("not.be.visible");
  });

  it("shows placeholders instead of adding recipes above others", () => {
    cy.intercept("GET", "/api/recipes", {
      body: [
        {id: "66b000000000000000000001", title: "Fluffy American Pancakes"},
      ],
      delay: 1000,
    });
    cy.visit("/");
    cy.get(".card-loading").should("have.length", 8);
    cy.get(".card").should("have.length", 0);
    cy.get("#no-results").should("not.be.visible");
    cy.get(".card").should("have.length", 1);
    cy.get(".card-loading").should("not.exist");
  });

  it("shows the last recipes straight away on the next visit", () => {
    const recipe = {
      id: "66b000000000000000000001",
      title: "Fluffy American Pancakes",
    };
    cy.intercept("GET", "/api/recipes", {body: [recipe]});
    cy.visit("/");
    cy.get(".card").should("have.length", 1);
    cy.intercept("GET", "/api/recipes", {body: [recipe], delay: 3000});
    cy.reload();
    cy.get(".card", {timeout: 1000}).should("have.length", 1);
  });

  it("does not remember private recipes", () => {
    cy.intercept("GET", "/api/recipes", {
      body: [
        {
          id: "66b000000000000000000004",
          title: "Classic Banana Bread",
          privacy: "private",
        },
      ],
    });
    cy.visit("/");
    cy.contains(".card", "Classic Banana Bread").should("exist");
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem("recipes")).to.eq("[]");
    });
  });

  it("hides the empty recipe boxes until the recipe arrives", () => {
    cy.intercept("GET", "/api/recipes/66b000000000000000000001", {
      body: {id: "66b000000000000000000001", title: "Fluffy American Pancakes"},
      delay: 1000,
    });
    cy.visit("/recipe.html?id=66b000000000000000000001");
    cy.get("#recipe-name").should("have.text", "Loading...");
    cy.get(".recipe-layout").should("not.be.visible");
    cy.get("#recipe-name").should("have.text", "Fluffy American Pancakes");
    cy.get(".recipe-layout").should("be.visible");
  });
});

describe("Recipe cards", () => {
  it("are not rebuilt by liking or searching, so pictures don't reload", () => {
    cy.visit("/");
    cy.wait("@account");
    cy.login();
    cy.get(".card").should("have.length", 7);
    cy.get(".card").first().invoke("attr", "data-test", "original");

    cy.get(".card").first().find('[aria-label="Like recipe"]').click();
    cy.get(".card").first().find(".heart").should("have.class", "on");
    cy.get("#search").type("sushi");
    cy.get(".card").should("have.length", 1);
    cy.get("#search").clear();
    cy.get(".card").should("have.length", 7);
    cy.get(".card").first().should("have.attr", "data-test", "original");
  });

  it("ask Cloudinary for smaller pictures", () => {
    cy.intercept("GET", "https://res.cloudinary.com/**", {statusCode: 404});
    cy.intercept("GET", "/api/recipes", {
      body: [
        {
          id: "66b000000000000000000001",
          title: "Fluffy American Pancakes",
          thumbnail_url:
            "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794566229/pexels-tochukwu-ekeh-2149052634-37648012.jpg",
        },
      ],
    });
    cy.visit("/");
    cy.contains(".card", "Fluffy American Pancakes")
      .find("img")
      .should("have.attr", "src")
      .and(
        "contain",
        "/upload/c_limit,w_600,q_auto,f_auto/v1794566229/pexels-tochukwu-ekeh",
      );
  });
});

describe("Searching from the recipe page", () => {
  it("shows the results on the home page", () => {
    cy.visit("/recipe.html?id=66b00000000000000000000c");
    cy.get("#search").type("sushi{enter}");
    cy.location("search").should("eq", "?search=sushi");
    cy.get("#search").should("have.value", "sushi");
    cy.get(".card").should("have.length", 1);
    cy.get(".card h3").should("have.text", "Crispy Sushi Roll");
  });

  it("does nothing if the search is empty", () => {
    cy.visit("/recipe.html?id=66b00000000000000000000c");
    cy.get("#search").type("{enter}");
    cy.location("pathname").should("match", /\/recipe(\.html)?$/);
  });
});

describe("Pages fit the screen", () => {
  const fits = () =>
    cy.document().should((doc) => {
      expect(doc.documentElement.scrollWidth).to.be.at.most(
        doc.documentElement.clientWidth,
      );
    });

  beforeEach(() => {
    asUser();
  });

  [320, 375, 768, 1024].forEach((width) => {
    it(`at ${width} pixels`, () => {
      cy.viewport(width, 800);
      [
        "/",
        "/recipe.html?id=66b00000000000000000000c",
        "/add-recipe.html",
        "/profile.html",
      ].forEach((path) => {
        cy.visit(path);
        fits();
      });
    });

    it(`at ${width} pixels with very long words in a recipe`, () => {
      const word = "Supercalifragilistic".repeat(5);
      const id = "66b000000000000000000001";
      const recipe = {
        id,
        title: word,
        description: word,
        ingredients: [{name: word}],
        steps: [{instruction: word}],
      };
      cy.intercept("GET", "/api/recipes", {body: [recipe]});
      cy.intercept("GET", `/api/recipes/${id}`, {body: recipe});
      cy.viewport(width, 800);
      cy.visit(`/recipe.html?id=${id}`);
      cy.get("#recipe-name").should("have.text", word);
      fits();
      cy.get(".green-box").each(($box) => {
        expect($box[0].scrollWidth).to.be.at.most($box[0].clientWidth);
      });
      cy.visit("/");
      cy.contains(".card", word).should("exist");
      fits();
    });
  });
});

describe("Form messages", () => {
  it("are red for errors and not for successes", () => {
    asUser();
    cy.visit("/add-recipe.html");
    cy.get("#title").type("Fluffy American Pancakes");
    cy.intercept("POST", "/api/recipes", {statusCode: 500, body: {}});
    cy.contains("button", "Add Publicly").click();
    cy.get("#message").should("have.class", "error");
    cy.intercept("POST", "/api/recipes", {statusCode: 201, body: {}});
    cy.contains("button", "Add Publicly").click();
    cy.get("#message")
      .should("contain.text", "added publicly")
      .and("not.have.class", "error");
  });
});

export {};
