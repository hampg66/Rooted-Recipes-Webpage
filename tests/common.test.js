// unit tests for the shared helpers in src/common.js
// vitest runs in node here, so the browser globals are replaced with small fakes
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {
  api,
  applyTheme,
  isLoggedIn,
  loadSet,
  logout,
  renderHeader,
  saveSet,
} from "../src/common.js";

// a tiny in-memory localStorage
function fakeStorage(initial = {}) {
  const data = {...initial};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    data,
  };
}

// builds the object fetch() resolves to
function fakeResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError("no body");
      return body;
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadSet", () => {
  it("returns an empty set when nothing is saved", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    expect(loadSet("likes").size).toBe(0);
  });

  it("returns the saved ids as a set", () => {
    vi.stubGlobal("localStorage", fakeStorage({likes: "[1,2,3]"}));
    expect([...loadSet("likes")]).toEqual([1, 2, 3]);
  });

  it("ignores saved data that is not an array", () => {
    vi.stubGlobal("localStorage", fakeStorage({likes: '{"a":1}'}));
    expect(loadSet("likes").size).toBe(0);
  });

  it("ignores saved data that is not valid JSON", () => {
    vi.stubGlobal("localStorage", fakeStorage({likes: "not json"}));
    expect(loadSet("likes").size).toBe(0);
  });

  it("returns an empty set when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadSet("likes").size).toBe(0);
  });
});

describe("saveSet", () => {
  it("saves a set as a JSON array", () => {
    const storage = fakeStorage();
    vi.stubGlobal("localStorage", storage);
    saveSet("favourites", new Set([4, 5]));
    expect(storage.data.favourites).toBe("[4,5]");
  });

  it("round-trips with loadSet", () => {
    vi.stubGlobal("localStorage", fakeStorage());
    saveSet("likes", new Set([2, 7]));
    expect([...loadSet("likes")]).toEqual([2, 7]);
  });

  it("does not throw when storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => saveSet("likes", new Set([1]))).not.toThrow();
  });
});

describe("api", () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("returns ok, status and the parsed body", async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, {role: "User"}));
    expect(await api("/api/account")).toEqual({
      ok: true,
      status: 200,
      body: {role: "User"},
    });
  });

  it("sends JSON headers and same-origin credentials by default", async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, {}));
    await api("/api/account");
    expect(fetchMock).toHaveBeenCalledWith("/api/account", {
      credentials: "same-origin",
      headers: {"Content-Type": "application/json"},
    });
  });

  it("passes extra options through", async () => {
    fetchMock.mockResolvedValue(fakeResponse(200, {}));
    await api("/api/login", {method: "POST", body: "{}"});
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      body: "{}",
    });
  });

  it("returns a null body for a 204 without reading it", async () => {
    const res = fakeResponse(204);
    res.json = vi.fn();
    fetchMock.mockResolvedValue(res);
    expect(await api("/api/logout", {method: "POST"})).toEqual({
      ok: true,
      status: 204,
      body: null,
    });
    expect(res.json).not.toHaveBeenCalled();
  });

  it("returns a null body when the response is not JSON", async () => {
    fetchMock.mockResolvedValue(fakeResponse(500));
    expect(await api("/api/account")).toEqual({
      ok: false,
      status: 500,
      body: null,
    });
  });

  it("reports ok: false for an error status", async () => {
    fetchMock.mockResolvedValue(fakeResponse(401, {error: "no"}));
    const result = await api("/api/login");
    expect(result.ok).toBe(false);
    expect(result.status).toBe(401);
    expect(result.body).toEqual({error: "no"});
  });

  it("lets network errors reach the caller", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    await expect(api("/api/account")).rejects.toThrow("offline");
  });
});

describe("isLoggedIn", () => {
  it("is true for a User", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse(200, {role: "User"})),
    );
    expect(await isLoggedIn()).toBe(true);
  });

  it("is false for a Guest", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse(200, {role: "Guest"})),
    );
    expect(await isLoggedIn()).toBe(false);
  });

  it("is false when the server returns an error, even with a User body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse(500, {role: "User"})),
    );
    expect(await isLoggedIn()).toBe(false);
  });

  it("is false when the body is missing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fakeResponse(200)));
    expect(await isLoggedIn()).toBe(false);
  });

  it("is false when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await isLoggedIn()).toBe(false);
  });
});

describe("logout", () => {
  it("posts to the logout endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(204));
    vi.stubGlobal("fetch", fetchMock);
    await logout();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/logout");
    expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  });

  it("does not throw when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    await expect(logout()).resolves.toBeUndefined();
  });
});

describe("renderHeader", () => {
  function fakeDocument() {
    const loginBtn = {textContent: ""};
    const accountLinks = [{hidden: false}, {hidden: false}];
    vi.stubGlobal("document", {
      getElementById: (id) => (id === "login-btn" ? loginBtn : null),
      querySelectorAll: (sel) =>
        sel === ".logged-in-only" ? accountLinks : [],
    });
    return {loginBtn, accountLinks};
  }

  it("shows Logout and the account links when logged in", () => {
    const {loginBtn, accountLinks} = fakeDocument();
    renderHeader(true);
    expect(loginBtn.textContent).toBe("Logout");
    expect(accountLinks.every((el) => el.hidden === false)).toBe(true);
  });

  it("shows Login and hides the account links when logged out", () => {
    const {loginBtn, accountLinks} = fakeDocument();
    renderHeader(false);
    expect(loginBtn.textContent).toBe("Login");
    expect(accountLinks.every((el) => el.hidden === true)).toBe(true);
  });

  it("does not throw when the page has no login button", () => {
    vi.stubGlobal("document", {
      getElementById: () => null,
      querySelectorAll: () => [],
    });
    expect(() => renderHeader(true)).not.toThrow();
  });
});

describe("applyTheme", () => {
  function setup() {
    const themeBtn = {
      textContent: "",
      attrs: {},
      setAttribute(name, value) {
        this.attrs[name] = value;
      },
    };
    const root = {dataset: {}};
    const storage = fakeStorage();
    vi.stubGlobal("document", {
      documentElement: root,
      getElementById: (id) => (id === "theme-btn" ? themeBtn : null),
    });
    vi.stubGlobal("localStorage", storage);
    return {themeBtn, root, storage};
  }

  it("turns dark mode on, updates the button and saves the choice", () => {
    const {themeBtn, root, storage} = setup();
    applyTheme("dark");
    expect(root.dataset.theme).toBe("dark");
    expect(themeBtn.textContent).toBe("☀️");
    expect(themeBtn.attrs["aria-label"]).toBe("Switch to light mode");
    expect(storage.data.theme).toBe("dark");
  });

  it("turns dark mode off, updates the button and saves the choice", () => {
    const {themeBtn, root, storage} = setup();
    root.dataset.theme = "dark";
    applyTheme("light");
    expect(root.dataset.theme).toBeUndefined();
    expect(themeBtn.textContent).toBe("🌙");
    expect(themeBtn.attrs["aria-label"]).toBe("Switch to dark mode");
    expect(storage.data.theme).toBe("light");
  });

  it("treats an unknown theme as light", () => {
    const {root} = setup();
    root.dataset.theme = "dark";
    applyTheme("purple");
    expect(root.dataset.theme).toBeUndefined();
  });

  it("still applies the theme when storage is blocked", () => {
    const {root} = setup();
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(() => applyTheme("dark")).not.toThrow();
    expect(root.dataset.theme).toBe("dark");
  });
});
