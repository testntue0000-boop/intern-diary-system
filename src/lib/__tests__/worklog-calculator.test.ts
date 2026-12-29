import { describe, expect, it } from "vitest";
import {
  buildExportFilename,
  buildPrintDocumentTitle,
  createEmptyTimetable,
  DINNER_MEAL_DESCRIPTION,
  evaluateDayShifts,
  generateWorklog,
  getFirstWorkdayOfMonth,
  LUNCH_MEAL_DESCRIPTION,
  MAX_DAILY_HOURS,
  MAX_WEEKLY_HOURS,
  NO_MEAL_DESCRIPTION,
  parseTargetHours,
  trimShiftToHours,
} from "@/lib/worklog-calculator";
import type { WorklogConfig } from "@/lib/types";

describe("worklog-calculator (3-slot 08:00-22:00)", () => {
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

  it("evaluates all 8 timetable combinations accurately", () => {
    // 1. 全空 -> 8:00 - 17:00 (8h, 12:00 - 13:00 用餐)
    expect(
      evaluateDayShifts({
        morningBusy: false,
        afternoonBusy: false,
        eveningBusy: false,
      })
    ).toEqual([
      {
        timeRange: "8:00 - 17:00",
        hours: 8,
        description: LUNCH_MEAL_DESCRIPTION,
        shiftType: "morning-afternoon",
      },
    ]);

    // 2. 只勾晚上 -> 8:00 - 17:00 (8h, 12:00 - 13:00 用餐)
    expect(
      evaluateDayShifts({
        morningBusy: false,
        afternoonBusy: false,
        eveningBusy: true,
      })
    ).toEqual([
      {
        timeRange: "8:00 - 17:00",
        hours: 8,
        description: LUNCH_MEAL_DESCRIPTION,
        shiftType: "morning-afternoon",
      },
    ]);

    // 3. 只勾早上 -> 13:00 - 22:00 (8h, 17:00 - 18:00 用餐)
    expect(
      evaluateDayShifts({
        morningBusy: true,
        afternoonBusy: false,
        eveningBusy: false,
      })
    ).toEqual([
      {
        timeRange: "13:00 - 22:00",
        hours: 8,
        description: DINNER_MEAL_DESCRIPTION,
        shiftType: "afternoon-evening",
      },
    ]);

    // 4. 只勾下午 -> 同日拆成兩列：8:00 - 12:00 (4h) + 18:00 - 22:00 (4h)，皆不需用餐註記
    expect(
      evaluateDayShifts({
        morningBusy: false,
        afternoonBusy: true,
        eveningBusy: false,
      })
    ).toEqual([
      {
        timeRange: "8:00 - 12:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "morning-only",
      },
      {
        timeRange: "18:00 - 22:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "evening-only",
      },
    ]);

    // 5. 勾午＋晚 -> 僅早上 8:00 - 12:00 (4h)
    expect(
      evaluateDayShifts({
        morningBusy: false,
        afternoonBusy: true,
        eveningBusy: true,
      })
    ).toEqual([
      {
        timeRange: "8:00 - 12:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "morning-only",
      },
    ]);

    // 6. 勾早＋晚 -> 僅下午 13:00 - 17:00 (4h)
    expect(
      evaluateDayShifts({
        morningBusy: true,
        afternoonBusy: false,
        eveningBusy: true,
      })
    ).toEqual([
      {
        timeRange: "13:00 - 17:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "afternoon-only",
      },
    ]);

    // 7. 勾早＋午 -> 僅晚上 18:00 - 22:00 (4h)
    expect(
      evaluateDayShifts({
        morningBusy: true,
        afternoonBusy: true,
        eveningBusy: false,
      })
    ).toEqual([
      {
        timeRange: "18:00 - 22:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "evening-only",
      },
    ]);

    // 8. 全勾 -> 不登記
    expect(
      evaluateDayShifts({
        morningBusy: true,
        afternoonBusy: true,
        eveningBusy: true,
      })
    ).toEqual([]);
  });

  it("trims morning-afternoon (8h) and afternoon-evening (8h) cleanly for 1..7h", () => {
    const ma = evaluateDayShifts({
      morningBusy: false,
      afternoonBusy: false,
      eveningBusy: false,
    })[0];
    expect(trimShiftToHours(ma, 7)).toMatchObject({
      timeRange: "8:00 - 16:00",
      hours: 7,
      description: LUNCH_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ma, 6)).toMatchObject({
      timeRange: "8:00 - 15:00",
      hours: 6,
      description: LUNCH_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ma, 5)).toMatchObject({
      timeRange: "8:00 - 14:00",
      hours: 5,
      description: LUNCH_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ma, 4)).toMatchObject({
      timeRange: "8:00 - 12:00",
      hours: 4,
      description: NO_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ma, 1)).toMatchObject({
      timeRange: "8:00 - 9:00",
      hours: 1,
      description: NO_MEAL_DESCRIPTION,
    });

    const ae = evaluateDayShifts({
      morningBusy: true,
      afternoonBusy: false,
      eveningBusy: false,
    })[0];
    expect(trimShiftToHours(ae, 7)).toMatchObject({
      timeRange: "13:00 - 21:00",
      hours: 7,
      description: DINNER_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ae, 6)).toMatchObject({
      timeRange: "13:00 - 20:00",
      hours: 6,
      description: DINNER_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ae, 5)).toMatchObject({
      timeRange: "13:00 - 19:00",
      hours: 5,
      description: DINNER_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ae, 4)).toMatchObject({
      timeRange: "13:00 - 17:00",
      hours: 4,
      description: NO_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(ae, 2)).toMatchObject({
      timeRange: "13:00 - 15:00",
      hours: 2,
      description: NO_MEAL_DESCRIPTION,
    });
  });

  it("trims 4h single-slot shifts (morning / afternoon / evening) accurately", () => {
    const evening = evaluateDayShifts({
      morningBusy: true,
      afternoonBusy: true,
      eveningBusy: false,
    })[0];
    expect(trimShiftToHours(evening, 3)).toMatchObject({
      timeRange: "18:00 - 21:00",
      hours: 3,
      description: NO_MEAL_DESCRIPTION,
    });
    expect(trimShiftToHours(evening, 1)).toMatchObject({
      timeRange: "18:00 - 19:00",
      hours: 1,
      description: NO_MEAL_DESCRIPTION,
    });
  });

  it("handles split-day (only afternoon busy) with 2 rows on same date and trims cleanly mid-day", () => {
    const timetable = createEmptyTimetable();
    // 週二（12/1）：只勾下午 -> 拆兩列 4h + 4h
    timetable[2] = {
      morningBusy: false,
      afternoonBusy: true,
      eveningBusy: false,
    };

    // 目標 6 小時 -> 12/1 早上 4h (8:00 - 12:00) + 12/1 晚上縮短為 2h (18:00 - 20:00)
    const config6: WorklogConfig = {
      name: "王小明",
      department: "資科系",
      targetHours: 6,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable,
      addedRedDays: [],
      removedRedDays: [],
    };
    const res6 = generateWorklog(config6);
    expect(res6.workdayCount).toBe(1);
    expect(res6.entries).toHaveLength(2);
    expect(res6.totalHours).toBe(6);
    expect(res6.reachedTarget).toBe(true);
    expect(res6.entries[0]).toMatchObject({
      entryId: "2026-12-01-0",
      dateDisplay: "12月1日",
      weekdayDisplay: "(二)",
      timeRange: "8:00 - 12:00",
      hours: 4,
      cumulativeHours: 4,
      description: NO_MEAL_DESCRIPTION,
    });
    expect(res6.entries[1]).toMatchObject({
      entryId: "2026-12-01-1",
      dateDisplay: "12月1日",
      weekdayDisplay: "(二)",
      timeRange: "18:00 - 20:00",
      hours: 2,
      cumulativeHours: 6,
      description: NO_MEAL_DESCRIPTION,
      isTrimmed: true,
    });

    // 目標 3 小時 -> 只排 12/1 早上 3h (8:00 - 11:00)，不產生晚上列
    const res3 = generateWorklog({ ...config6, targetHours: 3 });
    expect(res3.entries).toHaveLength(1);
    expect(res3.entries[0]).toMatchObject({
      timeRange: "8:00 - 11:00",
      hours: 3,
      cumulativeHours: 3,
    });
  });

  it("enforces daily <= 8h and weekly <= 40h invariants across an entire month", () => {
    const timetable = createEmptyTimetable();
    // 週一全空 (8h), 週二僅勾早 (8h), 週三僅勾午 (拆兩列 4+4=8h), 週四僅勾晚 (8h), 週五全空 (8h)
    timetable[2] = { morningBusy: true, afternoonBusy: false, eveningBusy: false };
    timetable[3] = { morningBusy: false, afternoonBusy: true, eveningBusy: false };
    timetable[4] = { morningBusy: false, afternoonBusy: false, eveningBusy: true };

    const result = generateWorklog({
      name: "陳小華",
      department: "",
      targetHours: null,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable,
      addedRedDays: [],
      removedRedDays: [],
    });

    // Verify daily sum <= 8 for every date
    const byDate = new Map<string, number>();
    for (const e of result.entries) {
      byDate.set(e.dateKey, (byDate.get(e.dateKey) ?? 0) + e.hours);
    }
    for (const hrs of byDate.values()) {
      expect(hrs).toBeLessThanOrEqual(MAX_DAILY_HOURS);
    }

    // Verify weekly sum <= 40 for every Mon-Sun week
    const byWeek = new Map<string, number>();
    for (const e of result.entries) {
      const dt = new Date(Date.UTC(e.year, e.month - 1, e.day));
      const dow = dt.getUTCDay();
      dt.setUTCDate(dt.getUTCDate() + (dow === 0 ? -6 : 1 - dow));
      const wk = dt.toISOString().slice(0, 10);
      byWeek.set(wk, (byWeek.get(wk) ?? 0) + e.hours);
    }
    for (const hrs of byWeek.values()) {
      expect(hrs).toBeLessThanOrEqual(MAX_WEEKLY_HOURS);
    }

    // Dec 2026 has 5 Wednesdays -> 22 workdays + 5 extra split rows = 27 rows!
    expect(result.workdayCount).toBe(22);
    expect(result.entries).toHaveLength(27);
    expect(result.totalDataRows).toBe(27);
    expect(result.totalHours).toBe(176);
  });

  it("stops cleanly at targetHours (30h -> 8+8+8+6 with 8:00 - 15:00)", () => {
    const result = generateWorklog({
      name: "王小明",
      department: "資訊科學系",
      targetHours: 30,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    });

    expect(result.entries).toHaveLength(4);
    expect(result.totalHours).toBe(30);
    expect(result.reachedTarget).toBe(true);
    expect(result.entries[3]).toMatchObject({
      dateDisplay: "12月4日",
      weekdayDisplay: "(五)",
      timeRange: "8:00 - 15:00",
      hours: 6,
      cumulativeHours: 30,
      description: LUNCH_MEAL_DESCRIPTION,
    });
  });

  it("reports shortfallHours accurately when target exceeds monthly capacity", () => {
    const result = generateWorklog({
      name: "陳小華",
      department: "",
      targetHours: 200,
      year: 2026,
      month: 12,
      firstWorkday: 1,
      timetable: createEmptyTimetable(),
      addedRedDays: [],
      removedRedDays: [],
    });

    expect(result.totalHours).toBe(176);
    expect(result.shortfallHours).toBe(24);
    expect(result.reachedTarget).toBe(false);
  });

  it("builds safe export filenames and PDF print document titles", () => {
    expect(buildExportFilename(2026, 4, "王小明")).toBe(
      "2026年04月_工作日誌_王小明.xlsx"
    );
    expect(buildPrintDocumentTitle("王小明", 4)).toBe("王小明-04月份工讀日誌");
    expect(buildPrintDocumentTitle("王小明", 12)).toBe("王小明-12月份工讀日誌");
  });
});
