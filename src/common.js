// Code shared by every page: API calls, the logged-in state, the header and dark mode.

export async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {"Content-Type": "application/json"},
    ...options,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return {ok: res.ok, status: res.status, body};
}

// Asks the server whether the session cookie belongs to a logged-in user.
export async function isLoggedIn() {
  try {
    const {ok, body} = await api("/api/account");
    return ok && body?.role === "User";
  } catch {
    return false;
  }
}

export async function logout() {
  try {
    await api("/api/logout", {method: "POST"});
  } catch {
    // Network failure: the cookie still expires server-side.
  }
}

// For pages only a logged-in user may see: sends guests back to the home page.
export async function requireLogin() {
  if (await isLoggedIn()) return true;
  alert("Please log in first");
  window.location.href = "index.html";
  return false;
}

// Shows the Login/Logout label and the links that only make sense when logged in.
export function renderHeader(loggedIn) {
  const loginBtn = document.getElementById("login-btn");
  if (loginBtn) loginBtn.textContent = loggedIn ? "Logout" : "Login";
  document.querySelectorAll(".logged-in-only").forEach((el) => {
    el.hidden = !loggedIn;
  });
}

// ---------- Likes and favourites ----------
// TODO: store these through the API (the Like and Favourite models exist, the routes do not yet).
export function loadSet(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

export function saveSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // storage blocked: the choice just won't be remembered
  }
}

// ---------- Dark / light mode ----------
// Each page's <head> applies the saved theme before drawing; this wires up the button.
export function applyTheme(theme) {
  const dark = theme === "dark";
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;

  const themeBtn = document.getElementById("theme-btn");
  if (themeBtn) {
    themeBtn.textContent = dark ? "☀️" : "🌙";
    themeBtn.setAttribute(
      "aria-label",
      dark ? "Switch to light mode" : "Switch to dark mode",
    );
  }

  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage blocked: theme just won't be remembered
  }
}

export function setupTheme() {
  const themeBtn = document.getElementById("theme-btn");
  themeBtn?.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme === "dark";
    applyTheme(isDark ? "light" : "dark");
  });
  applyTheme(
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
}

// Hide broken images until the real files are added
export function hideBrokenImages() {
  document.addEventListener(
    "error",
    (e) => {
      if (e.target.tagName === "IMG") e.target.style.visibility = "hidden";
    },
    true,
  );
}
