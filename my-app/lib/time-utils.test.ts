import { expect, test, describe } from "bun:test";
import { toDateTimeLocal } from "./time-utils";

describe("toDateTimeLocal", () => {
  test("formats a standard date correctly", () => {
    // new Date(year, monthIndex, day, hours, minutes) uses local time
    const date = new Date(2023, 10, 15, 14, 30); // Nov 15, 2023, 14:30
    expect(toDateTimeLocal(date)).toBe("2023-11-15T14:30");
  });

  test("pads single-digit month, day, hour, and minute", () => {
    const date = new Date(2024, 0, 5, 9, 5); // Jan 5, 2024, 09:05
    expect(toDateTimeLocal(date)).toBe("2024-01-05T09:05");
  });

  test("handles midnight correctly", () => {
    const date = new Date(2024, 11, 31, 0, 0); // Dec 31, 2024, 00:00
    expect(toDateTimeLocal(date)).toBe("2024-12-31T00:00");
  });

  test("handles end of day correctly", () => {
    const date = new Date(2024, 11, 31, 23, 59); // Dec 31, 2024, 23:59
    expect(toDateTimeLocal(date)).toBe("2024-12-31T23:59");
  });

  test("handles leap year date", () => {
    const date = new Date(2024, 1, 29, 12, 0); // Feb 29, 2024, 12:00
    expect(toDateTimeLocal(date)).toBe("2024-02-29T12:00");
  });

  test("handles single digit year", () => {
    const date = new Date(5, 0, 1, 12, 0); // Year 5, Jan 1
    // Note: Date constructor with year < 100 adds 1900 to it,
    // so we need to set the full year explicitly for years < 100
    date.setFullYear(5);
    expect(toDateTimeLocal(date)).toBe("5-01-01T12:00");
  });

  test("handles invalid dates by returning NaN-based string", () => {
    const date = new Date("invalid date string");
    expect(toDateTimeLocal(date)).toBe("NaN-NaN-NaNTNaN:NaN");
  });
});
