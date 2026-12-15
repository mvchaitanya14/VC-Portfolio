import type { YearMonth } from '../types/portfolio';

/** Months since year 0 — makes interval math trivial. */
export const toMonthIndex = (ym: YearMonth): number => {
  const [y, m] = ym.split('-').map(Number);
  return (y ?? 0) * 12 + ((m ?? 1) - 1);
};

export const nowYearMonth = (now = new Date()): YearMonth =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

export function formatYearMonth(ym: YearMonth | null | undefined, locale = 'en-US', presentLabel = 'Present'): string {
  if (!ym) return presentLabel;
  const [y, m] = ym.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, 1)),
  );
}

/** Inclusive month count: Jan–Jan is 1 month, Jan–Mar is 3. */
export function monthsBetween(start: YearMonth, end: YearMonth | null | undefined, now = new Date()): number {
  return Math.max(1, toMonthIndex(end ?? nowYearMonth(now)) - toMonthIndex(start) + 1);
}

export function formatDuration(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts: string[] = [];
  if (y) parts.push(`${y} yr${y > 1 ? 's' : ''}`);
  if (m) parts.push(`${m} mo${m > 1 ? 's' : ''}`);
  return parts.join(' ') || '1 mo';
}

/**
 * Total experience as the *union* of all role intervals, so overlapping jobs
 * (e.g. a TA role during a degree, or concurrent contracts) aren't double counted.
 */
export function totalMonths(ranges: { start: YearMonth; end?: YearMonth | null }[], now = new Date()): number {
  const intervals = ranges
    .map((r) => [toMonthIndex(r.start), toMonthIndex(r.end ?? nowYearMonth(now))] as const)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curStart = -Infinity;
  let curEnd = -Infinity;
  for (const [s, e] of intervals) {
    if (s > curEnd) {
      if (curEnd >= curStart && Number.isFinite(curStart)) total += curEnd - curStart + 1;
      curStart = s;
      curEnd = e;
    } else {
      curEnd = Math.max(curEnd, e);
    }
  }
  if (Number.isFinite(curStart)) total += curEnd - curStart + 1;
  return total;
}
