import { describe, expect, it } from 'vitest';
import { formatDuration, formatYearMonth, monthsBetween, totalMonths } from './date';

const NOW = new Date(Date.UTC(2026, 11, 15)); // Dec 2026

describe('date utils', () => {
  it('formats year-months and present', () => {
    expect(formatYearMonth('2021-09')).toBe('Sep 2021');
    expect(formatYearMonth(null)).toBe('Present');
  });

  it('counts months inclusively', () => {
    expect(monthsBetween('2025-01', '2025-05')).toBe(5);
    expect(monthsBetween('2026-06', null, NOW)).toBe(7);
  });

  it('formats durations', () => {
    expect(formatDuration(1)).toBe('1 mo');
    expect(formatDuration(12)).toBe('1 yr');
    expect(formatDuration(26)).toBe('2 yrs 2 mos');
  });

  it('merges overlapping intervals when totalling experience', () => {
    const total = totalMonths(
      [
        { start: '2020-01', end: '2020-12' }, // 12
        { start: '2020-06', end: '2021-03' }, // overlaps, adds Jan–Mar 2021 = 3
        { start: '2022-01', end: '2022-02' }, // 2
      ],
      NOW,
    );
    expect(total).toBe(17);
  });
});
