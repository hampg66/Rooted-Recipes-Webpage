// comments on the recipe page
const id = "66b000000000000000000001";
const mine = {
  id: "6af62282cd72fcf7b6d0ccb5",
  username: "jamesbakes",
  content: "These were really fluffy. Great breakfast idea!",
  created_at: "2026-11-12T20:33:06.000Z",
  edited: false,
  is_owner: true,
};
const theirs = {
  id: "6af622c3cd72fcf7b6d0ccbb",
  username: "maya_meals",
  content: "I served these with fresh berries.",
  created_at: "2026-11-12T20:34:11.000Z",
  edited: false,
  is_owner: false,
};
const picture =
  "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794568106/pexels-karla-denissy-prado-58867470-8590707.jpg";
const newComment = {
  id: "6af622e5cd72fcf7b6d0ccbd",
  content: "Simple and fresh. Perfect for lunch.",
};
const editedContent = "I added a little chilli and it was delicious.";

const visitRecipe = () => {
  cy.visit(`/recipe.html?id=${id}`);
  cy.wait("@comments");
};

const myComment = () => cy.contains(".comment", mine.username);

beforeEach(() => {
  cy.stubApi();
  cy.intercept("GET", `/api/recipes/${id}`, {
    body: {id, title: "Fluffy American Pancakes"},
  });
  cy.intercept("GET", `/api/recipes/${id}/comments`, {
    body: [theirs, mine],
  }).as("comments");
});

describe("Reading comments", () => {
  it("shows a guest the comments, and asks them to log in to add one", () => {
    cy.intercept("GET", `/api/recipes/${id}/comments`, {
      body: [theirs],
    }).as("comments");
    visitRecipe();
    cy.get("#comments-heading").should("have.text", "Comments (1)");
    cy.get(".comment-top").should("have.text", "maya_meals · 12 Nov 2026");
    cy.get("#comment-form").should("not.be.visible");
    cy.get("#comment-login").should("be.visible");
    cy.get(".comment button").should("not.exist");
  });

  it("does not treat a comment as HTML", () => {
    const content = `<b>${theirs.content}</b>`;
    cy.intercept("GET", `/api/recipes/${id}/comments`, {
      body: [{...theirs, content}],
    }).as("comments");
    visitRecipe();
    cy.get(".comment-text").should("have.text", content);
    cy.get(".comment-text b").should("not.exist");
  });

  it("shows the profile picture, or an initial if there isn't one", () => {
    cy.intercept("GET", "https://res.cloudinary.com/**", {
      headers: {"Content-Type": "image/svg+xml"},
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
    });
    cy.intercept("GET", `/api/recipes/${id}/comments`, {
      body: [{...theirs, picture}, mine],
    }).as("comments");
    visitRecipe();
    cy.contains(".comment", theirs.username)
      .find("img.avatar")
      .should("have.attr", "src")
      .and("contain", "/upload/c_limit,w_100,q_auto,f_auto/");
    myComment().find("span.avatar").should("have.text", "J");
  });

  it("shows an initial if the profile picture won't load", () => {
    cy.intercept("GET", "https://res.cloudinary.com/**", {statusCode: 404});
    cy.intercept("GET", `/api/recipes/${id}/comments`, {
      body: [{...theirs, picture}],
    }).as("comments");
    visitRecipe();
    cy.get("span.avatar").should("have.text", "M");
  });

  it("says when there are no comments", () => {
    cy.intercept("GET", `/api/recipes/${id}/comments`, {body: []}).as(
      "comments",
    );
    visitRecipe();
    cy.get("#no-comments").should("be.visible");
  });

  it("says when the comments can't be loaded", () => {
    cy.intercept("GET", `/api/recipes/${id}/comments`, {
      statusCode: 500,
      body: {},
    }).as("comments");
    visitRecipe();
    cy.get("#comment-message").should("contain.text", "Could not load");
    cy.get("#recipe-name").should("have.text", "Fluffy American Pancakes");
  });

  it("are not shown on missing recipes", () => {
    cy.visit("/recipe.html?id=65f000000000000000000009");
    cy.wait("@account");
    cy.get("#recipe-name").should("have.text", "Recipe not found");
    cy.get("#comments-section").should("not.be.visible");
  });
});

describe("Writing comments", () => {
  beforeEach(() => {
    cy.intercept("GET", "/api/account", {body: {role: "User"}});
    visitRecipe();
    cy.get(".comment").should("have.length", 2);
  });

  it("adds a comment to the top of the list", () => {
    cy.intercept("POST", `/api/recipes/${id}/comments`, (req) =>
      req.reply({
        statusCode: 201,
        body: {...mine, id: newComment.id, ...req.body},
      }),
    ).as("add");
    cy.get("#comment-input").type(`  ${newComment.content}  `);
    cy.contains("button", "Post comment").click();
    cy.wait("@add")
      .its("request.body")
      .should("deep.equal", {content: newComment.content});
    cy.get(".comment").should("have.length", 3);
    cy.get(".comment-text").first().should("have.text", newComment.content);
    cy.get("#comments-heading").should("have.text", "Comments (3)");
    cy.get("#comment-input").should("have.value", "");
  });

  it("keeps the comment if it can't be saved", () => {
    cy.intercept("POST", `/api/recipes/${id}/comments`, {
      statusCode: 401,
      body: {},
    });
    cy.get("#comment-input").type(newComment.content);
    cy.contains("button", "Post comment").click();
    cy.get("#comment-message").should("contain.text", "log in again");
    cy.get("#comment-input").should("have.value", newComment.content);
  });

  it("only offers to edit or delete the user's own comments", () => {
    myComment().find("button").should("have.length", 2);
    cy.contains(".comment", theirs.username).find("button").should("not.exist");
  });

  it("edits a comment", () => {
    cy.intercept("PUT", `/api/comments/${mine.id}`, (req) =>
      req.reply({body: {...mine, ...req.body, edited: true}}),
    );
    myComment().contains("button", "Edit").click();
    cy.get(".comment .comment-box")
      .should("be.focused")
      .and("have.value", mine.content)
      .clear()
      .type(editedContent);
    cy.contains("button", "Save").click();
    myComment().find(".comment-text").should("have.text", editedContent);
    myComment().find(".comment-top").should("contain.text", "(edited)");
    cy.get(".comment .comment-box").should("not.exist");
  });

  it("leaves the comment alone if editing is cancelled", () => {
    cy.intercept("PUT", "/api/comments/*").as("edit");
    myComment().contains("button", "Edit").click();
    cy.get(".comment .comment-box").clear().type(editedContent);
    cy.contains("button", "Cancel").click();
    myComment().find(".comment-text").should("have.text", mine.content);
    cy.get("@edit.all").should("have.length", 0);
  });

  it("keeps the edit open if it can't be saved", () => {
    cy.intercept("PUT", `/api/comments/${mine.id}`, {
      statusCode: 500,
      body: {error: "Something went wrong. Please try again."},
    });
    myComment().contains("button", "Edit").click();
    cy.get(".comment .comment-box").clear().type(editedContent);
    cy.contains("button", "Save").click();
    cy.get("#comment-message").should("contain.text", "went wrong");
    cy.get(".comment .comment-box").should("have.value", editedContent);
  });

  it("deletes a comment after asking first", () => {
    cy.intercept("DELETE", `/api/comments/${mine.id}`, {statusCode: 204}).as(
      "delete",
    );
    cy.on("window:confirm", () => true);
    myComment().contains("button", "Delete").click();
    cy.wait("@delete");
    cy.get(".comment").should("have.length", 1);
    cy.get("#comments-heading").should("have.text", "Comments (1)");
  });

  it("does not delete a comment if the user cancels", () => {
    cy.intercept("DELETE", "/api/comments/*", {statusCode: 204}).as("delete");
    cy.on("window:confirm", () => false);
    myComment().contains("button", "Delete").click();
    cy.get("@delete.all").should("have.length", 0);
    cy.get(".comment").should("have.length", 2);
  });
});

export {};
