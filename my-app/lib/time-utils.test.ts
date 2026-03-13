import { expect, test, describe } from "bun:test";
import { formatDate } from "./time-utils";

describe("formatDate", () => {
  test("formats date correctly (double digit month and day)", () => {
    // Note: Date months are 0-indexed, so 11 is December
    const date = new Date(2023, 11, 25);
    expect(formatDate(date)).toBe("2023-12-25");
  });

  test("pads single digit month and day with zeros", () => {
    const date = new Date(2024, 0, 5); // January 5th
    expect(formatDate(date)).toBe("2024-01-05");
  });

  test("handles leap year date correctly", () => {
    const date = new Date(2024, 1, 29); // February 29th
    expect(formatDate(date)).toBe("2024-02-29");
  });

  test("handles date with single digit month and double digit day", () => {
    const date = new Date(2023, 4, 15); // May 15th
    expect(formatDate(date)).toBe("2023-05-15");
  });

  test("handles date with double digit month and single digit day", () => {
    const date = new Date(2023, 9, 7); // October 7th
    expect(formatDate(date)).toBe("2023-10-07");
  });

  test("handles very old dates", () => {
    const date = new Date(1900, 0, 1);
    expect(formatDate(date)).toBe("1900-01-01");
  });

  test("handles far future dates", () => {
    const date = new Date(3000, 11, 31);
    expect(formatDate(date)).toBe("3000-12-31");
  });
});
