import { describe, expect, it } from "bun:test";
import { formatTime } from "./time-utils";

describe("formatTime", () => {
  it("formats standard time correctly", () => {
    // 14:30
    const date = new Date();
    date.setHours(14, 30, 0, 0);
    expect(formatTime(date)).toBe("14:30");
  });

  it("pads single digit hours and minutes", () => {
    // 01:05
    const date = new Date();
    date.setHours(1, 5, 0, 0);
    expect(formatTime(date)).toBe("01:05");
  });

  it("handles midnight correctly", () => {
    // 00:00
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    expect(formatTime(date)).toBe("00:00");
  });

  it("handles end of day correctly", () => {
    // 23:59
    const date = new Date();
    date.setHours(23, 59, 0, 0);
    expect(formatTime(date)).toBe("23:59");
  });

  it("ignores seconds and milliseconds", () => {
    // 10:15:30.500 -> 10:15
    const date = new Date();
    date.setHours(10, 15, 30, 500);
    expect(formatTime(date)).toBe("10:15");
  });
});
