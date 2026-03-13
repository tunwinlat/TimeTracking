import { describe, it, expect } from 'bun:test';
import { formatDate } from './time-utils';

describe('formatDate', () => {
  it('should format a typical date correctly', () => {
    // Note: Month is 0-indexed in JS Date
    const date = new Date(2023, 9, 15); // Oct 15, 2023
    expect(formatDate(date)).toBe('2023-10-15');
  });

  it('should pad single-digit months with zero', () => {
    const date = new Date(2024, 2, 15); // Mar 15, 2024
    expect(formatDate(date)).toBe('2024-03-15');
  });

  it('should pad single-digit days with zero', () => {
    const date = new Date(2024, 10, 5); // Nov 5, 2024
    expect(formatDate(date)).toBe('2024-11-05');
  });

  it('should pad both single-digit months and days with zero', () => {
    const date = new Date(2025, 0, 1); // Jan 1, 2025
    expect(formatDate(date)).toBe('2025-01-01');
  });

  it('should format a leap year date correctly', () => {
    const date = new Date(2024, 1, 29); // Feb 29, 2024
    expect(formatDate(date)).toBe('2024-02-29');
  });

  it('should format an end-of-year date correctly', () => {
    const date = new Date(2023, 11, 31); // Dec 31, 2023
    expect(formatDate(date)).toBe('2023-12-31');
  });
});
