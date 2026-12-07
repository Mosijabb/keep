import { describe, expect, it } from "vitest";
import { hashPin, isValidPin, verifyPin } from "./pin";

// Low iteration count keeps the suite fast; production uses PIN_ITERATIONS.
const FAST = 1_000;

describe("PIN hashing", () => {
  it("verifies the correct PIN", async () => {
    const { pinHash, pinSalt } = await hashPin("4821", FAST);
    expect(await verifyPin("4821", pinHash, pinSalt)).toBe(true);
  });

  it("rejects a wrong PIN", async () => {
    const { pinHash, pinSalt } = await hashPin("4821", FAST);
    expect(await verifyPin("4822", pinHash, pinSalt)).toBe(false);
    expect(await verifyPin("", pinHash, pinSalt)).toBe(false);
  });

  it("salts each hash", async () => {
    const a = await hashPin("1234", FAST);
    const b = await hashPin("1234", FAST);
    expect(a.pinSalt).not.toBe(b.pinSalt);
    expect(a.pinHash).not.toBe(b.pinHash);
  });

  it("uses the production iteration count by default", async () => {
    const { pinHash } = await hashPin("1234");
    expect(pinHash.startsWith("pbkdf2-sha256$310000$")).toBe(true);
  });

  it("rejects malformed stored hashes", async () => {
    expect(await verifyPin("1234", "md5$1$abc", "AAAA")).toBe(false);
    expect(await verifyPin("1234", "pbkdf2-sha256$zero$abc", "AAAA")).toBe(false);
  });

  it("only accepts 4-12 digit PINs", async () => {
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("123456789012")).toBe(true);
    expect(isValidPin("1234567890123")).toBe(false);
    await expect(hashPin("12")).rejects.toThrow();
  });
});
