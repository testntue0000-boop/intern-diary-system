import { describe, expect, it } from "vitest";
import {
  AFTERNOON_ONLY_DESCRIPTION,
  buildExportFilename,
  buildPrintDocumentTitle,
  createEmptyTimetable,
  evaluateShift,
  FULL_DAY_DESCRIPTION,
  generateWorklog,
  getFirstWorkdayOfMonth,
  parseTargetHours,
  PARTIAL_DAY_DESCRIPTION,
  trimShiftToHours,
} from "@/lib/worklog-calculator";
import type { WorklogConfig } from "@/lib/types";

describe("worklog-calculator", () => {
  it("computes the first non-red workday of a month accurately", () => {
    expect(getFirstWorkdayOfMonth(2026, 12)).toBe(1);
    expect(getFirstWorkdayOfMonth(2026, 1)).toBe(2);
    expect(getFirstWorkdayOfMonth(2026, 5)).toBe(4);
    expect(getFirstWorkdayOfMonth(2026, 11)).toBe(2);
  });

  it("validates integer target hours strictly", () => {
    expect(parseTargetHours("40")).toBe(40);
    expect(parseTargetHours(" 1 ")).toBe(1);
    expect(parseTargetHours("")).toBeNull();
    expect(parseTargetHours("0")).toBeNull();
    expect(parseTargetHours("-5")).toBeNull();
    expect(parseTargetHours("30.5")).toBeNull();
    expect(parseTargetHours("abc")).toBeNull();
  });

  it("evaluates all 4 timetable shift rules accurately", () => {
    expect(FULL_DAY_DESCRIPTION).toBe("協助計畫事項（12:00 - 13:00 用餐）");

    expect(evaluateShift({ morningBusy: false, afternoonBusy: false })).toEqual({
      timeRange: "9:00 - 18:00",
      hours: 8,
      description: FULL_DAY_DESCRIPTION,
      shiftType: "full",
    });

    expect(AFTERNOON_ONLY_DESCRIPTION).toBe(
      "協助計畫事項（17:00 - 18:00 用餐）"
    );

    expect(evaluateShift({ morningBusy: true, afternoonBusy: false })).toEqual({
      timeRange: "13:00 - 19:00",
      hours: 5,
      description: AFTERNOON_ONLY_DESCRIPTION,
      shiftType: "afternoon-only",
    });

    expect(evaluateShift({ morningBusy: false, afternoonBusy: true })).toEqual({
      timeRange: "9:00 - 12:00",
      hours: 3,
      description: PARTIAL_DAY_DESCRIPTION,
      shiftType: "morning-only",
    });

    expect(
      evaluateShift({ morningBusy: true, afternoonBusy: true })
    ).toBeNull();
  });

  it("trims full-day (8h) shifts cleanly for every remaining hour from 1 to 7", () => {
    const fullShift = evaluateShift({
      morningBusy: false,
      afternoonBusy: false,
    })!;

    expect(trimShiftToHours(fullShift, 7)).toMatchObject({
      timeRange: "9:00 - 17:00",
      hours: 7,
      description: FULL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(fullShift, 6)).toMatchObject({
      timeRange: "9:00 - 16:00",
      hours: 6,
      description: FULL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(fullShift, 5)).toMatchObject({
      timeRange: "9:00 - 15:00",
      hours: 5,
      description: FULL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    // Remaining 4h on full day -> 13:00 - 17:00 (avoids lunch break, no meal note)
    expect(trimShiftToHours(fullShift, 4)).toMatchObject({
      timeRange: "13:00 - 17:00",
      hours: 4,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(fullShift, 3)).toMatchObject({
      timeRange: "9:00 - 12:00",
      hours: 3,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(fullShift, 2)).toMatchObject({
      timeRange: "9:00 - 11:00",
      hours: 2,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(fullShift, 1)).toMatchObject({
      timeRange: "9:00 - 10:00",
      hours: 1,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
  });

  it("trims half-day shifts (5h afternoon / 3h morning) accurately", () => {
    const afternoon = evaluateShift({
      morningBusy: true,
      afternoonBusy: false,
    })!;
    expect(trimShiftToHours(afternoon, 4)).toMatchObject({
      timeRange: "13:00 - 17:00",
      hours: 4,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(afternoon, 3)).toMatchObject({
      timeRange: "13:00 - 16:00",
      hours: 3,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(afternoon, 2)).toMatchObject({
      timeRange: "13:00 - 15:00",
      hours: 2,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(afternoon, 1)).toMatchObject({
      timeRange: "13:00 - 14:00",
      hours: 1,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });

    const morning = evaluateShift({
      morningBusy: false,
      afternoonBusy: true,
    })!;
    expect(trimShiftToHours(morning, 2)).toMatchObject({
      timeRange: "9:00 - 11:00",
      hours: 2,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
    expect(trimShiftToHours(morning, 1)).toMatchObject({
      timeRange: "9:00 - 10:00",
      hours: 1,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
  });

  it("stops immediately once targetHours is reached and trims the final day (30h -> 8+8+8+6)", () => {
    const config: WorklogConfig = {
      name: "王小明",
      department: "資訊科學系",
      targetHours: 30,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    };

    const result = generateWorklog(config);
    expect(result.entries).toHaveLength(4);
    expect(result.totalHours).toBe(30);
    expect(result.reachedTarget).toBe(true);
    expect(result.shortfallHours).toBe(0);
    expect(result.maxPossibleHours).toBe(176);
    expect(result.totalDataRows).toBe(20);

    expect(result.entries.map((e) => e.hours)).toEqual([8, 8, 8, 6]);
    expect(result.entries.map((e) => e.cumulativeHours)).toEqual([
      8, 16, 24, 30,
    ]);
    expect(result.entries[3]).toMatchObject({
      dateDisplay: "12月4日",
      weekdayDisplay: "(五)",
      timeRange: "9:00 - 16:00",
      hours: 6,
      cumulativeHours: 30,
      description: FULL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
  });

  it("stops with 4h trimmed full day as 13:00 - 17:00 without meal note (20h -> 8+8+4)", () => {
    const config: WorklogConfig = {
      name: "王小明",
      department: "",
      targetHours: 20,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    };

    const result = generateWorklog(config);
    expect(result.entries).toHaveLength(3);
    expect(result.totalHours).toBe(20);
    expect(result.reachedTarget).toBe(true);
    expect(result.entries[2]).toMatchObject({
      timeRange: "13:00 - 17:00",
      hours: 4,
      cumulativeHours: 20,
      description: PARTIAL_DAY_DESCRIPTION,
      isTrimmed: true,
    });
  });

  it("reports shortfallHours accurately when target exceeds monthly capacity", () => {
    const config: WorklogConfig = {
      name: "陳小華",
      department: "",
      targetHours: 200,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    };

    const result = generateWorklog(config);
    expect(result.entries).toHaveLength(22);
    expect(result.totalHours).toBe(176);
    expect(result.maxPossibleHours).toBe(176);
    expect(result.shortfallHours).toBe(24);
    expect(result.reachedTarget).toBe(false);
    expect(result.totalDataRows).toBe(22);
  });

  it("keeps minimum 20 rows with mixed timetable (5h/3h/8h), custom start day, and manual red days", () => {
    const timetable = createEmptyTimetable();
    timetable[1] = { morningBusy: true, afternoonBusy: true }; // Mon skip
    timetable[2] = { morningBusy: true, afternoonBusy: false }; // Tue 5h (13:00 - 18:00)
    timetable[3] = { morningBusy: false, afternoonBusy: true }; // Wed 3h (9:00 - 12:00)

    const config: WorklogConfig = {
      name: "陳小華",
      department: "",
      targetHours: null,
      year: 2026,
      month: 12,
      firstWorkday: 14,
      timetable,
      addedRedDays: ["2026-12-17"],
      removedRedDays: [],
    };

    const result = generateWorklog(config);
    expect(result.entries.map((e) => e.dateKey)).toEqual([
      "2026-12-15",
      "2026-12-16",
      "2026-12-18",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ]);
    expect(result.entries.map((e) => e.hours)).toEqual([
      5, 3, 8, 5, 3, 8, 5, 3, 8,
    ]);
    expect(result.totalDataRows).toBe(20);
    expect(result.totalHours).toBe(48);
  });

  it("allows unmarking a built-in national holiday", () => {
    const config: WorklogConfig = {
      name: "林同學",
      department: "資科二",
      targetHours: 40,
      year: 2026,
      month: 12,
      firstWorkday: 24,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: ["2026-12-25"],
    };

    const result = generateWorklog(config);
    expect(result.entries.some((e) => e.dateKey === "2026-12-25")).toBe(true);
  });

  it("builds safe export filenames and PDF print document titles", () => {
    expect(buildExportFilename(2026, 4, "王小明")).toBe(
      "2026年04月_工作日誌_王小明.xlsx"
    );
    expect(buildExportFilename(2026, 12, " 王 / 小明 ")).toBe(
      "2026年12月_工作日誌_王_小明.xlsx"
    );
    expect(buildPrintDocumentTitle("王小明", 4)).toBe("王小明-04月份工讀日誌");
    expect(buildPrintDocumentTitle("王小明", 12)).toBe("王小明-12月份工讀日誌");
    expect(buildPrintDocumentTitle(" 陳 / 小華 ", 9)).toBe(
      "陳_小華-09月份工讀日誌"
    );
  });
});
