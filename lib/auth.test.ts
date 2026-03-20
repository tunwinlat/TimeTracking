import { expect, test, describe } from "bun:test";
import { generateToken } from "./auth";

describe("generateToken", () => {
  test("returns a string", () => {
    const token = generateToken();
    expect(typeof token).toBe("string");
  });

  test("returns a 64-character string", () => {
    const token = generateToken();
    expect(token.length).toBe(64);
  });

  test("returns a valid hex string", () => {
    const token = generateToken();
    const hexRegex = /^[0-9a-f]+$/i;
    expect(hexRegex.test(token)).toBe(true);
  });

  test("returns unique values", () => {
    const token1 = generateToken();
    const token2 = generateToken();
    expect(token1).not.toBe(token2);
  });
});
