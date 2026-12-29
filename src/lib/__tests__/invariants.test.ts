import { describe, expect, it } from "vitest";
import {
  DINNER_MEAL_DESCRIPTION,
  generateWorklog,
  getMonthCalendarDays,
  LUNCH_MEAL_DESCRIPTION,
  MAX_DAILY_HOURS,
  MAX_WEEKLY_HOURS,
  NO_MEAL_DESCRIPTION,
} from "@/lib/worklog-calculator";
import type { DayAvailability, WeekdayKey, WeeklyTimetable } from "@/lib/types";

const ALL_8_AVAILABILITIES: DayAvailability[] = [
  { morningBusy: false, afternoonBusy: false, eveningBusy: false },
  { morningBusy: false, afternoonBusy: false, eveningBusy: true },
  { morningBusy: true, afternoonBusy: false, eveningBusy: false },
  { morningBusy: false, afternoonBusy: true, eveningBusy: false },
  { morningBusy: false, afternoonBusy: true, eveningBusy: true },
  { morningBusy: true, afternoonBusy: false, eveningBusy: true },
  { morningBusy: true, afternoonBusy: true, eveningBusy: false },
  { morningBusy: true, afternoonBusy: true, eveningBusy: true },
];

function parseTimeRangeSpanHours(timeRange: string): number {
  const match = timeRange.match(/^(\d+):00 - (\d+):00$/);
  expect(match, `Invalid timeRange format: ${timeRange}`).not.toBeNull();
  if (!match) return 0;
  const start = Number(match[1]);
  const end = Number(match[2]);
  expect(start).toBeGreaterThanOrEqual(8);
  expect(end).toBeLessThanOrEqual(22);
  expect(end).toBeGreaterThan(start);
  return end - start;
}

function getMondayWeekKey(year: number, month: number, day: number): string {
  const dt = new Date(Date.UTC(year, month - 1, day));
  const dow = dt.getUTCDay();
  dt.setUTCDate(dt.getUTCDate() + (dow === 0 ? -6 : 1 - dow));
  return dt.toISOString().slice(0, 10);
}

function assertAllWorklogInvariants(
  year: number,
  month: number,
  firstWorkday: number,
  targetHours: number | null,
  timetable: WeeklyTimetable,
  addedRedDays: string[] = [],
  removedRedDays: string[] = []
) {
  const result = generateWorklog({
    name: "測試員",
    department: "資訊科學系",
    targetHours,
    year,
    month,
    firstWorkday,
    timetable,
    addedRedDays,
    removedRedDays,
  });

  const calMap = new Map(
    getMonthCalendarDays(year, month, addedRedDays, removedRedDays).map((d) => [
      d.dateKey,
      d,
    ])
  );

  const dailyTotals = new Map<string, number>();
  const weeklyTotals = new Map<string, number>();
  const seenIds = new Set<string>();
  let runningTotal = 0;

  for (const entry of result.entries) {
    // 1. Unique entryId
    expect(seenIds.has(entry.entryId)).toBe(false);
    seenIds.add(entry.entryId);

    // 2. Never weekend or active red day, never before firstWorkday
    const calDay = calMap.get(entry.dateKey);
    expect(calDay).toBeDefined();
    expect(calDay?.isWeekend).toBe(false);
    expect(calDay?.isRedDay).toBe(false);
    expect(entry.day).toBeGreaterThanOrEqual(firstWorkday);

    // 3. Valid integer hours 1..8
    expect(Number.isInteger(entry.hours)).toBe(true);
    expect(entry.hours).toBeGreaterThanOrEqual(1);
    expect(entry.hours).toBeLessThanOrEqual(MAX_DAILY_HOURS);

    // 4. Meal note rule & time span math consistency
    const span = parseTimeRangeSpanHours(entry.timeRange);
    if (entry.hours > 4) {
      expect([LUNCH_MEAL_DESCRIPTION, DINNER_MEAL_DESCRIPTION]).toContain(
        entry.description
      );
      expect(span).toBe(entry.hours + 1); // 1 hour meal deducted
    } else {
      expect(entry.description).toBe(NO_MEAL_DESCRIPTION);
      expect(span).toBe(entry.hours); // no meal break
    }

    // 5. Running cumulative sum
    runningTotal += entry.hours;
    expect(entry.cumulativeHours).toBe(runningTotal);

    // 6. Accumulate daily and weekly hours
    dailyTotals.set(
      entry.dateKey,
      (dailyTotals.get(entry.dateKey) ?? 0) + entry.hours
    );
    const wk = getMondayWeekKey(entry.year, entry.month, entry.day);
    weeklyTotals.set(wk, (weeklyTotals.get(wk) ?? 0) + entry.hours);
  }

  // 7. STRICT daily <= 8h invariant
  for (const [dateKey, hours] of dailyTotals.entries()) {
    expect(hours, `Daily hours exceeded 8 on ${dateKey}`).toBeLessThanOrEqual(
      MAX_DAILY_HOURS
    );
  }

  // 8. STRICT weekly <= 40h invariant
  for (const [weekKey, hours] of weeklyTotals.entries()) {
    expect(hours, `Weekly hours exceeded 40 in week ${weekKey}`).toBeLessThanOrEqual(
      MAX_WEEKLY_HOURS
    );
  }

  // 9. Target hours & row count invariants
  expect(result.totalHours).toBe(runningTotal);
  expect(result.workdayCount).toBe(dailyTotals.size);
  expect(result.totalDataRows).toBe(Math.max(20, result.entries.length));
  if (targetHours !== null) {
    expect(result.totalHours).toBeLessThanOrEqual(targetHours);
    expect(result.totalHours + result.shortfallHours).toBe(targetHours);
    expect(result.reachedTarget).toBe(result.totalHours === targetHours);
  }
}

describe("exhaustive labor-law & math invariants (daily <= 8h, weekly <= 40h)", () => {
  it("never exceeds 8h/day or 40h/week across ALL 60 months of 2025-2029 (incl. leap year 2028) for all 8 uniform schedules", () => {
    const years = [2025, 2026, 2027, 2028, 2029];
    for (const year of years) {
      for (let month = 1; month <= 12; month++) {
        for (const avail of ALL_8_AVAILABILITIES) {
          const tt: WeeklyTimetable = {
            1: avail,
            2: avail,
            3: avail,
            4: avail,
            5: avail,
          };
          assertAllWorklogInvariants(year, month, 1, null, tt);
        }
      }
    }
  });

  it("holds all invariants for every integer targetHours from 1 to 190 with mixed split-day schedules", () => {
    const mixedTimetable: WeeklyTimetable = {
      1: { morningBusy: false, afternoonBusy: false, eveningBusy: false }, // 8h lunch
      2: { morningBusy: true, afternoonBusy: false, eveningBusy: false }, // 8h dinner
      3: { morningBusy: false, afternoonBusy: true, eveningBusy: false }, // 4+4 split
      4: { morningBusy: true, afternoonBusy: false, eveningBusy: true }, // 4h PM only
      5: { morningBusy: true, afternoonBusy: true, eveningBusy: false }, // 4h EVE only
    };

    for (let target = 1; target <= 190; target++) {
      assertAllWorklogInvariants(2026, 12, 1, target, mixedTimetable);
    }
  });

  it("holds all invariants when built-in holidays are unmarked and all 5 days are split-days (44 rows)", () => {
    const allSplit: WeeklyTimetable = {
      1: { morningBusy: false, afternoonBusy: true, eveningBusy: false },
      2: { morningBusy: false, afternoonBusy: true, eveningBusy: false },
      3: { morningBusy: false, afternoonBusy: true, eveningBusy: false },
      4: { morningBusy: false, afternoonBusy: true, eveningBusy: false },
      5: { morningBusy: false, afternoonBusy: true, eveningBusy: false },
    };

    // Unmark Dec 25 -> 23 weekdays * 2 rows = 46 rows, 184 hours
    assertAllWorklogInvariants(
      2026,
      12,
      1,
      200,
      allSplit,
      [],
      ["2026-12-25"]
    );
  });

  it("holds all invariants across 500 deterministic pseudo-random 5-day timetable combinations", () => {
    let seed = 20261229;
    const nextInt = (max: number) => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed % max;
    };

    for (let trial = 0; trial < 500; trial++) {
      const year = 2025 + nextInt(5);
      const month = 1 + nextInt(12);
      const firstWorkday = 1 + nextInt(20);
      const targetHours = 1 + nextInt(180);
      const tt = {} as WeeklyTimetable;
      for (const wd of [1, 2, 3, 4, 5] as WeekdayKey[]) {
        tt[wd] = ALL_8_AVAILABILITIES[nextInt(8)];
      }
      assertAllWorklogInvariants(year, month, firstWorkday, targetHours, tt);
    }
  });
});
