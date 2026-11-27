const categories = [
  { name: "Pizza", image: "src/images/pizza.jpg" },
  { name: "Pasta", image: "src/images/pasta.jpg" },
  { name: "Chicken", image: "src/images/chicken.jpg" },
  { name: "Fish", image: "src/images/fish.jpg" },
  { name: "Vegetarian", image: "src/images/vegetarian.jpg" },
  { name: "Vegan", image: "src/images/vegan.jpg" },
  { name: "Desserts", image: "src/images/desserts.jpg" },
];

const recipes = [
  { id: 1, name: "Cheesy Spaghetti", category: "Pasta", image: "src/images/spaghetti.jpg" },
  { id: 2, name: "Crispy Sushi Roll", category: "Fish", image: "src/images/sushi.jpg" },
  { id: 3, name: "Chicken Wrap", category: "Chicken", image: "src/images/wrap.jpg" },
  { id: 4, name: "Chicken Korma", category: "Chicken", image: "src/images/korma.jpg" },
  { id: 5, name: "Salmon and Rice", category: "Fish", image: "src/images/salmon.jpg" },
  { id: 6, name: "Eclairs", category: "Desserts", image: "src/images/eclairs.jpg" },
  { id: 7, name: "Chickpea Salad", category: "Vegan", image: "src/images/chickpea.jpg" },
];

let loggedIn = localStorage.getItem("loggedIn") === "true";
let likes = JSON.parse(localStorage.getItem("likes")) || [];
let favourites = JSON.parse(localStorage.getItem("favourites")) || [];
let searchText = "";
let selectedCategory = "";

const page = document.body.id;

if ((page === "likes" || page === "favourites") && !loggedIn) {
  alert("Please log in first");
  window.location.href = "index.html";
}

function updateHeader() {
  document.getElementById("login-btn").style.display = loggedIn ? "none" : "inline";

  const links = document.querySelectorAll(".logged-in-only");
  links.forEach((link) => {
    link.style.display = loggedIn ? "inline" : "none";
  });
}

document.getElementById("login-btn").addEventListener("click", openLogin);

document.getElementById("logout-btn").addEventListener("click", () => {
  loggedIn = false;
  localStorage.setItem("loggedIn", "false");
  window.location.href = "index.html";
});

document.getElementById("search").addEventListener("input", (e) => {
  searchText = e.target.value.toLowerCase();
  showRecipes();
});

const themeBtn = document.getElementById("theme-btn");

if (localStorage.getItem("darkMode") === "true") {
  document.body.classList.add("dark");
  themeBtn.textContent = "☀️";
}

themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  themeBtn.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("darkMode", isDark);
});

function openLogin() {
  const popup = document.getElementById("login-popup");
  if (popup) {
    popup.style.display = "flex";
  } else {
    window.location.href = "index.html";
  }
}

const loginForm = document.getElementById("login-form");

if (loginForm) {
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loggedIn = true;
    localStorage.setItem("loggedIn", "true");
    document.getElementById("login-popup").style.display = "none";
    loginForm.reset();
    updateHeader();
  });

  document.getElementById("close-popup").addEventListener("click", () => {
    document.getElementById("login-popup").style.display = "none";
  });
}

function showCategories() {
  const box = document.getElementById("categories");
  if (!box) return;

  box.innerHTML = "";
  categories.forEach((cat) => {
    const selected = selectedCategory === cat.name ? "selected" : "";
    box.innerHTML += `
      <div class="category ${selected}" onclick="pickCategory('${cat.name}')">
        <div class="circle" style="background-image: url(${cat.image}); background-size: cover; background-position: center;"></div>
        <p>${cat.name}</p>
      </div>`;
  });
}

function pickCategory(name) {
 
  if (selectedCategory === name) {
    selectedCategory = "";
  } else {
    selectedCategory = name;
  }
  showCategories();
  showRecipes();
}

function showRecipes() {
  const box = document.getElementById("recipes");
  let list = recipes;

  if (page === "likes") list = list.filter((r) => likes.includes(r.id));
  if (page === "favourites") list = list.filter((r) => favourites.includes(r.id));
  if (selectedCategory) list = list.filter((r) => r.category === selectedCategory);
  if (searchText) list = list.filter((r) => r.name.toLowerCase().includes(searchText));

  box.innerHTML = "";

  if (list.length === 0) {
    box.innerHTML = "<p class='empty'>Nothing here yet.</p>";
    return;
  }

  list.forEach((recipe) => {
    const liked = likes.includes(recipe.id) ? "on" : "";
    const saved = favourites.includes(recipe.id) ? "on" : "";

    box.innerHTML += `
      <div class="card">
        <a href="recipe.html?id=${recipe.id}">
          <div class="card-pic" style="background-image: url(${recipe.image}); background-size: cover; background-position: center;"></div>
          <p>${recipe.name}</p>
        </a>
        <button class="save-btn ${saved}" onclick="toggleFavourite(${recipe.id})">&#9873;</button>
        <button class="like-btn ${liked}" onclick="toggleLike(${recipe.id})">&#9829;</button>
      </div>`;
  });
}

function toggleLike(id) {
  if (!loggedIn) {
    openLogin();
    return;
  }

  if (likes.includes(id)) {
    likes = likes.filter((x) => x !== id);
  } else {
    likes.push(id);
  }
  localStorage.setItem("likes", JSON.stringify(likes));
  showRecipes();
}

function toggleFavourite(id) {
  if (!loggedIn) {
    openLogin();
    return;
  }

  if (favourites.includes(id)) {
    favourites = favourites.filter((x) => x !== id);
  } else {
    favourites.push(id);
  }
  localStorage.setItem("favourites", JSON.stringify(favourites));
  showRecipes();
}

updateHeader();
showCategories();
showRecipes();
