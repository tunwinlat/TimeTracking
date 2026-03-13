import { expect, test, describe } from "bun:test";
import { cn } from "./utils";

describe("cn utility", () => {
  test("merges base and utility classes", () => {
    expect(cn("bg-red-500 text-white", "font-bold")).toBe("bg-red-500 text-white font-bold");
  });

  test("resolves tailwind merge conflicts", () => {
    // text-sm should be overridden by text-lg
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
  });

  test("handles arrays", () => {
    expect(cn(["p-4", "m-4"])).toBe("p-4 m-4");
  });

  test("handles conditional classes with objects", () => {
    expect(cn("p-4", { "bg-blue-500": true, "bg-red-500": false })).toBe("p-4 bg-blue-500");
  });

  test("handles falsy, null, and undefined values safely", () => {
    expect(cn("text-black", null, undefined, false, "", "bg-white")).toBe("text-black bg-white");
  });

  test("complex combinations", () => {
    const isError = true;
    expect(
      cn(
        "base-class",
        isError && "text-red-500",
        { "opacity-50": isError },
        ["m-2", "p-2"],
        "text-blue-500" // overrides text-red-500 from earlier
      )
    ).toBe("base-class opacity-50 m-2 p-2 text-blue-500");
  });
});
