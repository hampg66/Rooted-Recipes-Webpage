import {createRequire} from "node:module";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const {hashPassword, verifyPassword, Guest, User} = require("../src/index.jsx");

describe("hashPassword", () => {
  it("stores a 16-byte salt and a 64-byte scrypt hash as hex", async () => {
    const stored = await hashPassword("correct horse");
    expect(stored).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
  });

  it("never stores the password itself", async () => {
    const stored = await hashPassword("correct horse");
    expect(stored).not.toContain("correct horse");
  });

  it("uses a new salt each time, so the same password hashes differently", async () => {
    const first = await hashPassword("same password");
    const second = await hashPassword("same password");
    expect(first).not.toBe(second);
  });
});

describe("verifyPassword", () => {
  it("accepts the right password", async () => {
    const stored = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", stored)).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const stored = await hashPassword("correct horse");
    expect(await verifyPassword("Correct horse", stored)).toBe(false);
    expect(await verifyPassword("", stored)).toBe(false);
  });

  it.each([
    ["an empty string", ""],
    ["a value with no salt", "abcdef"],
    ["a missing hash", "abcdef:"],
    ["null", null],
    ["undefined", undefined],
  ])("returns false instead of throwing for %s", async (_label, stored) => {
    expect(await verifyPassword("anything", stored)).toBe(false);
  });

  it("returns false when the stored hash has the wrong length", async () => {
    const [salt] = (await hashPassword("pw")).split(":");
    expect(await verifyPassword("pw", `${salt}:abcd`)).toBe(false);
  });
});

describe("account classes", () => {
  it("a Guest has the Guest role", () => {
    expect(new Guest().role).toBe("Guest");
  });

  it("a User has the User role and optional fields default to null", () => {
    const user = new User({id: "1", username: "sam", email: "sam@x.com"});
    expect(user.role).toBe("User");
    expect(user.profile_picture).toBeNull();
    expect(user.bio).toBeNull();
  });
});
