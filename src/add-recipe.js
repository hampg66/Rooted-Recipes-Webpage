if (localStorage.getItem("loggedIn") !== "true") {
  alert("Please log in first");
  window.location.href = "index.html";
}

if (localStorage.getItem("darkMode") === "true") {
  document.body.classList.add("dark");
}

const form = document.getElementById("recipe-form");
const picInput = document.getElementById("pic-input");
const picBox = document.getElementById("pic-box");
const message = document.getElementById("message");

picInput.addEventListener("change", () => {
  const file = picInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    picBox.style.backgroundImage = `url(${reader.result})`;
    picBox.textContent = "";
  };
  reader.readAsDataURL(file);
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const visibility = e.submitter.value; // "private" or "public"
  const myRecipes = JSON.parse(localStorage.getItem("myRecipes")) || [];

  myRecipes.push({
    title: form.elements.title.value,
    description: form.elements.description.value,
    prep: form.elements.prep.value,
    cook: form.elements.cook.value,
    servings: form.elements.servings.value,
    ingredients: form.elements.ingredients.value,
    instructions: form.elements.instructions.value,
    visibility: visibility,
  });

  localStorage.setItem("myRecipes", JSON.stringify(myRecipes));

  message.textContent = visibility === "public" ? "Recipe added publicly!" : "Recipe added privately!";
  form.reset();
  picBox.style.backgroundImage = "";
  picBox.textContent = "Add image";
});
