// shared helpers used by all the pages

export async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: {"Content-Type": "application/json"},
    ...options,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return {ok: res.ok, status: res.status, body};
}

// check with the server if we're logged in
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
    // ignore errors here
  }
}

// send guests back to the home page
export async function requireLogin() {
  if (await isLoggedIn()) return true;
  alert("Please log in first");
  window.location.href = "index.html";
  return false;
}

export function wasLoggedIn() {
  return document.documentElement.dataset.loggedIn !== undefined;
}

// update the login button and show/hide the account links
export function renderHeader(loggedIn) {
  const loginBtn = document.getElementById("login-btn");
  if (loginBtn) loginBtn.textContent = loggedIn ? "Logout" : "Login";
  document.documentElement.toggleAttribute("data-logged-in", loggedIn);

  try {
    localStorage.setItem("loggedIn", loggedIn);
  } catch {
    // localStorage may not work
  }
}

export function showMessage(text, isError = false) {
  const message = document.getElementById("message");
  message.textContent = text;
  message.classList.toggle("error", isError);
}

// ---------- Likes and favourites ----------
// TODO: save these to the database once we have API routes for them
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
    // localStorage might be blocked
  }
}

// ---------- Dark / light mode ----------
// the saved theme is applied in each page's <head>, this just sets up the button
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
    // localStorage might be blocked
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

// hide images that fail to load (we don't have all the images yet)
export function hideBrokenImages() {
  document.addEventListener(
    "error",
    (e) => {
      if (e.target.tagName === "IMG") e.target.style.visibility = "hidden";
    },
    true,
  );
}
