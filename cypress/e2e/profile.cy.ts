const profile = {
  username: "jamesbakes",
  display_name: "James Brown",
  bio: "Baking breads, cakes and everything in between.",
  favourite_food: "",
  picture: null,
};
const picture =
  "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794567790/pexels-rhk-photo-67119324-15963714.jpg";
const newPicture =
  "https://res.cloudinary.com/ydpwb2qg/image/upload/v1794566827/pexels-shameel-mukkath-3421394-11161425.jpg";
const photo = "src/images/pizza.jpg";

const save = () => cy.contains("button", "Update profile").click();
const choosePicture = (file: Cypress.FileReference = photo) =>
  cy.get("#pic-input").selectFile(file, {force: true});
const pictureShown = () => cy.get("#pic-circle").invoke("attr", "style");

const visitProfile = (body: object = profile) => {
  cy.intercept("GET", "/api/profile", {body}).as("profile");
  cy.visit("/profile.html");
  cy.wait("@profile");
  cy.get("#username").should("have.value", profile.username);
};

beforeEach(() => {
  cy.stubApi();
  cy.intercept("GET", "/api/account", {body: {role: "User"}});
  cy.intercept("PUT", "/api/profile", (req) =>
    req.reply({body: {...profile, ...req.body}}),
  ).as("save");
});

describe("Profile details", () => {
  it("are filled in from the account", () => {
    visitProfile();
    cy.get("#name").should("have.value", profile.display_name);
    cy.get("#bio").should("have.value", profile.bio);
    cy.get("#food").should("have.value", "");
    cy.get("#username").should("have.attr", "readonly");
  });

  it("are saved without touching the picture", () => {
    visitProfile({...profile, picture});
    cy.get("#food").type("Eclairs");
    save();
    cy.wait("@save").its("request.body").should("deep.equal", {
      display_name: profile.display_name,
      bio: profile.bio,
      favourite_food: "Eclairs",
    });
    cy.get("#message").should("have.text", "Profile updated!");
  });

  it("are kept on the form if saving fails", () => {
    cy.intercept("PUT", "/api/profile", {statusCode: 401, body: {}});
    visitProfile();
    cy.get("#food").type("Eclairs");
    save();
    cy.get("#message")
      .should("contain.text", "log in again")
      .and("have.class", "error");
    cy.get("#food").should("have.value", "Eclairs");
  });

  it("can't be saved if they didn't load, so they aren't wiped", () => {
    cy.intercept("GET", "/api/profile", {statusCode: 500, body: {}});
    cy.visit("/profile.html");
    cy.get("#message").should("contain.text", "Could not load your profile");
    cy.contains("button", "Update profile").should("be.disabled");
  });

  it("are hidden until they load", () => {
    cy.intercept("GET", "/api/profile", {body: profile, delay: 1000});
    cy.visit("/profile.html");
    cy.get("#profile-form").should("not.be.visible");
    cy.get("#profile-form").should("be.visible");
    cy.get("#name").should("have.value", profile.display_name);
  });

  it("clears any profile the old page left in the browser", () => {
    cy.intercept("GET", "/api/profile", {body: profile}).as("profile");
    cy.visit("/profile.html", {
      onBeforeLoad: (win) => win.localStorage.setItem("profile", "{}"),
    });
    cy.wait("@profile");
    cy.window().then((win) => {
      expect(win.localStorage.getItem("profile")).to.eq(null);
    });
  });
});

describe("Profile picture", () => {
  it("shows the saved picture", () => {
    visitProfile({...profile, picture});
    pictureShown().should("contain", "pexels-rhk-photo");
    cy.contains("button", "Remove picture").should("be.visible");
  });

  it("is shrunk, uploaded and saved", () => {
    visitProfile();
    cy.contains("button", "Remove picture").should("not.be.visible");
    choosePicture();
    cy.contains("button", "Remove picture").should("be.visible");
    cy.get("@upload.all").should("have.length", 0);
    save();
    cy.wait("@upload")
      .its("request")
      .should(({headers, body}) => {
        const sent = Cypress.Buffer.from(body).toString("latin1");
        expect(sent).to.contain("rooted_recipes_upload");
        expect(sent).to.contain("Content-Type: image/jpeg");
        expect(sent.length).to.be.lessThan(200000);
        expect(headers).not.to.have.property("cookie");
      });
    cy.wait("@save").its("request.body.picture").should("eq", newPicture);
    cy.get("#message").should("have.text", "Profile updated!");
  });

  it("isn't uploaded twice if saving has to be retried", () => {
    cy.intercept("PUT", "/api/profile", {statusCode: 500, body: {}}).as("fail");
    visitProfile();
    choosePicture();
    cy.contains("button", "Remove picture").should("be.visible");
    save();
    cy.wait("@fail");
    cy.get("#message").should("contain.text", "Could not save");
    save();
    cy.wait("@fail").its("request.body.picture").should("eq", newPicture);
    cy.get("@upload.all").should("have.length", 1);
  });

  it("stops the profile saving if the upload fails", () => {
    cy.intercept("POST", "https://api.cloudinary.com/**", {
      statusCode: 400,
      body: {error: {message: "Upload preset not found"}},
    });
    visitProfile();
    choosePicture();
    cy.contains("button", "Remove picture").should("be.visible");
    save();
    cy.get("#message")
      .should("contain.text", "Could not upload")
      .and("have.class", "error");
    cy.get("@save.all").should("have.length", 0);
  });

  it("can be removed", () => {
    visitProfile({...profile, picture});
    cy.contains("button", "Remove picture").click();
    cy.get("#pic-circle").should("contain.text", "Profile");
    save();
    cy.wait("@save").its("request.body.picture").should("eq", null);
  });

  it("rejects a file that isn't a picture and keeps the old one", () => {
    visitProfile({...profile, picture});
    choosePicture({
      contents: Cypress.Buffer.from("not a picture"),
      fileName: "notes.txt",
      mimeType: "text/plain",
    });
    cy.get("#message").should("contain.text", "can't be used");
    pictureShown().should("contain", "pexels-rhk-photo");
    save();
    cy.wait("@save").its("request.body").should("not.have.property", "picture");
  });
});

export {};
