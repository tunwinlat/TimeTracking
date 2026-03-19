import { describe, expect, test, jest } from "bun:test";
import { debounce } from "./debounce";

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe("debounce", () => {
  test("should execute after the wait time", async () => {
    const mockFn = jest.fn();
    const debouncedFn = debounce(mockFn, 10);

    debouncedFn();
    expect(mockFn).not.toHaveBeenCalled();

    await sleep(20);
    expect(mockFn).toHaveBeenCalledTimes(1);
  });

  test("should reset timer if called multiple times within wait period", async () => {
    const mockFn = jest.fn();
    const debouncedFn = debounce(mockFn, 20);

    debouncedFn();
    await sleep(10);
    debouncedFn();
    await sleep(10);
    debouncedFn();
    await sleep(10);

    expect(mockFn).not.toHaveBeenCalled();

    await sleep(25);
    expect(mockFn).toHaveBeenCalledTimes(1);
  });

  test("should use arguments from the last call", async () => {
    const mockFn = jest.fn();
    const debouncedFn = debounce(mockFn, 10);

    debouncedFn("first");
    await sleep(5);
    debouncedFn("second");
    await sleep(20);

    expect(mockFn).toHaveBeenCalledTimes(1);
    expect(mockFn).toHaveBeenCalledWith("second");
  });

  test("should be callable again after execution", async () => {
    const mockFn = jest.fn();
    const debouncedFn = debounce(mockFn, 10);

    debouncedFn();
    await sleep(20);
    expect(mockFn).toHaveBeenCalledTimes(1);

    debouncedFn();
    await sleep(20);
    expect(mockFn).toHaveBeenCalledTimes(2);
  });
});
