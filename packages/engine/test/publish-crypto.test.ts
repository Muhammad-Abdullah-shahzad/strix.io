import { describe, expect, it } from "vitest";
import { TokenCipher } from "../src/publish/crypto";

describe("token encryption (AES-256-GCM)", () => {
  const cipher = new TokenCipher("a test key that is long enough");

  it("round-trips, with a fresh IV every time", () => {
    const secret = "1//0refresh-token-with-unicode-é";
    const a = cipher.encrypt(secret, "yt-refresh:u1:UC1");
    const b = cipher.encrypt(secret, "yt-refresh:u1:UC1");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1.")).toBe(true);
    expect(a).not.toContain("refresh-token");
    expect(cipher.decrypt(a, "yt-refresh:u1:UC1")).toBe(secret);
    expect(cipher.decrypt(b, "yt-refresh:u1:UC1")).toBe(secret);
    expect(cipher.decrypt(cipher.encrypt(""), "")).toBe("");
  });

  it("refuses another context, another key, or a changed value", () => {
    const sealed = cipher.encrypt("token", "yt-refresh:u1:UC1");
    expect(() => cipher.decrypt(sealed, "yt-refresh:u2:UC1")).toThrow();
    expect(() => new TokenCipher("another key").decrypt(sealed, "yt-refresh:u1:UC1")).toThrow();
    const raw = Buffer.from(sealed.slice(3), "base64url");
    raw[raw.length - 1]! ^= 1;
    expect(() => cipher.decrypt(`v1.${raw.toString("base64url")}`, "yt-refresh:u1:UC1")).toThrow();
    expect(() => cipher.decrypt("plain-token")).toThrow();
    expect(() => cipher.decrypt("v1.AAAA")).toThrow();
  });
});
