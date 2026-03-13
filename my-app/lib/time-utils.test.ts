import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { formatDuration, formatTime, formatDate, toDateTimeLocal } from "./time-utils";

describe("time-utils", () => {
  let originalTz: string | undefined;

  beforeAll(() => {
    originalTz = process.env.TZ;
    process.env.TZ = "UTC";
  });

  afterAll(() => {
    process.env.TZ = originalTz;
  });

  describe("formatDuration", () => {
    test("formats 0 seconds correctly", () => {
      expect(formatDuration(0)).toBe("00:00:00");
    });

    test("formats seconds only correctly", () => {
      expect(formatDuration(59)).toBe("00:00:59");
      expect(formatDuration(9)).toBe("00:00:09");
    });

    test("formats minutes and seconds correctly", () => {
      expect(formatDuration(60)).toBe("00:01:00");
      expect(formatDuration(125)).toBe("00:02:05");
      expect(formatDuration(3599)).toBe("00:59:59");
    });

    test("formats hours, minutes, and seconds correctly", () => {
      expect(formatDuration(3600)).toBe("01:00:00");
      expect(formatDuration(3661)).toBe("01:01:01");
      expect(formatDuration(86399)).toBe("23:59:59");
    });
  });

  describe("formatTime", () => {
    test("formats time as HH:MM", () => {
      // 2023-01-01T08:05:09.000Z
      const dateMorning = new Date("2023-01-01T08:05:09Z");
      expect(formatTime(dateMorning)).toBe("08:05");

      // 2023-01-01T15:30:45.000Z
      const dateAfternoon = new Date("2023-01-01T15:30:45Z");
      expect(formatTime(dateAfternoon)).toBe("15:30");

      // Midnight
      const dateMidnight = new Date("2023-01-01T00:00:00Z");
      expect(formatTime(dateMidnight)).toBe("00:00");

      // Noon
      const dateNoon = new Date("2023-01-01T12:00:00Z");
      expect(formatTime(dateNoon)).toBe("12:00");
    });
  });

  describe("formatDate", () => {
    test("formats date as MMM D, YYYY", () => {
      const date1 = new Date("2023-01-01T15:30:45Z");
      expect(formatDate(date1)).toBe("Jan 1, 2023");

      const date2 = new Date("2023-12-31T15:30:45Z");
      expect(formatDate(date2)).toBe("Dec 31, 2023");
    });
  });

  describe("toDateTimeLocal", () => {
    test("formats date for datetime-local input", () => {
      const date = new Date("2023-01-05T08:05:09Z");
      expect(toDateTimeLocal(date)).toBe("2023-01-05T08:05");

      const datePM = new Date("2023-10-15T15:30:45Z");
      expect(toDateTimeLocal(datePM)).toBe("2023-10-15T15:30");
    });
  });
});
