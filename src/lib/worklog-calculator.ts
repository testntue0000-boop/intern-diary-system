import { getBuiltInHolidayName } from "./taiwan-holidays";
import type {
  CalendarDayInfo,
  DayAvailability,
  WeekdayKey,
  WeeklyTimetable,
  WorklogConfig,
  WorklogEntry,
  WorklogResult,
} from "./types";

export const MIN_TEMPLATE_ROWS = 20;

export const WEEKDAY_CHINESE: Record<number, string> = {
  0: "日",
  1: "一",
  2: "二",
  3: "三",
  4: "四",
  5: "五",
  6: "六",
};

export const FULL_DAY_DESCRIPTION = "協助計畫事項（12:00 - 13:00 用餐）";
export const AFTERNOON_ONLY_DESCRIPTION = "協助計畫事項（17:00 - 18:00 用餐）";
export const PARTIAL_DAY_DESCRIPTION = "協助計畫事項";

export function createEmptyTimetable(): WeeklyTimetable {
  return {
    1: { morningBusy: false, afternoonBusy: false },
    2: { morningBusy: false, afternoonBusy: false },
    3: { morningBusy: false, afternoonBusy: false },
    4: { morningBusy: false, afternoonBusy: false },
    5: { morningBusy: false, afternoonBusy: false },
  };
}

export function formatDateKey(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * 0 (週日) ~ 6 (週六)
 */
export function getDayOfWeek(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day).getDay();
}

export function formatWeekdayDisplay(dayOfWeek: number): string {
  return `(${WEEKDAY_CHINESE[dayOfWeek] ?? ""})`;
}

export function formatDateDisplay(month: number, day: number): string {
  return `${month}月${day}日`;
}

/**
 * 取得指定月份中每一天的日曆與紅字狀態
 */
export function getMonthCalendarDays(
  year: number,
  month: number,
  addedRedDays: string[] = [],
  removedRedDays: string[] = []
): CalendarDayInfo[] {
  const addedSet = new Set(addedRedDays);
  const removedSet = new Set(removedRedDays);
  const totalDays = getDaysInMonth(year, month);
  const result: CalendarDayInfo[] = [];

  for (let day = 1; day <= totalDays; day++) {
    const dateKey = formatDateKey(year, month, day);
    const dayOfWeek = getDayOfWeek(year, month, day);
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const builtInHolidayName = getBuiltInHolidayName(dateKey);
    const isManuallyAdded = addedSet.has(dateKey);
    const isManuallyRemoved = removedSet.has(dateKey);

    // 週六日恆為紅字；平日則依「(內建假日且未被手動取消) 或 手動新增」決定
    const isRedDay =
      isWeekend ||
      (builtInHolidayName !== null && !isManuallyRemoved) ||
      isManuallyAdded;

    result.push({
      dateKey,
      day,
      dayOfWeek,
      isWeekend,
      builtInHolidayName,
      isManuallyAdded,
      isManuallyRemoved,
      isRedDay,
    });
  }

  return result;
}

/**
 * 取得當月第一個非紅字工作日（幾號）；若整月皆紅字則回傳 1
 */
export function getFirstWorkdayOfMonth(
  year: number,
  month: number,
  addedRedDays: string[] = [],
  removedRedDays: string[] = []
): number {
  const days = getMonthCalendarDays(year, month, addedRedDays, removedRedDays);
  const firstOpen = days.find((d) => !d.isRedDay);
  return firstOpen ? firstOpen.day : 1;
}

/**
 * 根據單日課表計算排班規則；若上下午皆有課回傳 null（不填該日）
 */
export function evaluateShift(availability: DayAvailability): {
  timeRange: string;
  hours: 8 | 5 | 3;
  description: string;
  shiftType: "full" | "afternoon-only" | "morning-only";
} | null {
  const { morningBusy, afternoonBusy } = availability;

  if (morningBusy && afternoonBusy) {
    return null;
  }
  if (!morningBusy && !afternoonBusy) {
    return {
      timeRange: "9:00 - 18:00",
      hours: 8,
      description: FULL_DAY_DESCRIPTION,
      shiftType: "full",
    };
  }
  if (morningBusy && !afternoonBusy) {
    return {
      timeRange: "13:00 - 19:00",
      hours: 5,
      description: AFTERNOON_ONLY_DESCRIPTION,
      shiftType: "afternoon-only",
    };
  }
  return {
    timeRange: "9:00 - 12:00",
    hours: 3,
    description: PARTIAL_DAY_DESCRIPTION,
    shiftType: "morning-only",
  };
}

/**
 * 將單日排班縮短為指定的正整數時數（1 <= requestedHours < shift.hours），剛好湊滿目標時數：
 * - full (原 8h, 9:00 - 18:00, 午休 12:00 - 13:00):
 *   - 5~7h: 9:00 起算加上 1 小時用餐（12:00 - 13:00），故結束時間為 (10 + h):00，並註明用餐
 *   - 4h: 13:00 - 17:00（避開午休、免註明用餐）
 *   - 1~3h: 9:00 - (9 + h):00（免註明用餐）
 * - afternoon-only (原 5h, 13:00 - 19:00, 用餐 17:00 - 18:00):
 *   - 1~4h: 13:00 - (13 + h):00（4小時以內，結束於 17:00 前，免註明用餐）
 * - morning-only (原 3h, 9:00 - 12:00):
 *   - 1~2h: 9:00 - (9 + h):00（免註明用餐）
 */
export function trimShiftToHours(
  shift: {
    timeRange: string;
    hours: 8 | 5 | 3;
    description: string;
    shiftType: "full" | "afternoon-only" | "morning-only";
  },
  requestedHours: number
): {
  timeRange: string;
  hours: number;
  description: string;
  shiftType: "full" | "afternoon-only" | "morning-only";
  isTrimmed: boolean;
} {
  if (requestedHours >= shift.hours) {
    return { ...shift, isTrimmed: false };
  }

  const h = Math.max(1, Math.floor(requestedHours));

  if (shift.shiftType === "full") {
    if (h >= 5) {
      return {
        timeRange: `9:00 - ${10 + h}:00`,
        hours: h,
        description: FULL_DAY_DESCRIPTION,
        shiftType: "full",
        isTrimmed: true,
      };
    }
    if (h === 4) {
      return {
        timeRange: "13:00 - 17:00",
        hours: 4,
        description: PARTIAL_DAY_DESCRIPTION,
        shiftType: "full",
        isTrimmed: true,
      };
    }
    return {
      timeRange: `9:00 - ${9 + h}:00`,
      hours: h,
      description: PARTIAL_DAY_DESCRIPTION,
      shiftType: "full",
      isTrimmed: true,
    };
  }

  if (shift.shiftType === "afternoon-only") {
    return {
      timeRange: `13:00 - ${13 + h}:00`,
      hours: h,
      description: PARTIAL_DAY_DESCRIPTION,
      shiftType: "afternoon-only",
      isTrimmed: true,
    };
  }

  return {
    timeRange: `9:00 - ${9 + h}:00`,
    hours: h,
    description: PARTIAL_DAY_DESCRIPTION,
    shiftType: "morning-only",
    isTrimmed: true,
  };
}

/**
 * 解析目標時數輸入字串；合法正整數回傳數字，否則回傳 null
 */
export function parseTargetHours(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) return null;
  return parsed;
}

/**
 * 依據完整設定產出當月工作日誌明細與統計
 */
export function generateWorklog(config: WorklogConfig): WorklogResult {
  const {
    year,
    month,
    firstWorkday,
    timetable,
    addedRedDays,
    removedRedDays,
    targetHours,
  } = config;

  const normalizedTarget =
    targetHours !== null && Number.isInteger(targetHours) && targetHours >= 1
      ? targetHours
      : null;

  const calendarDays = getMonthCalendarDays(
    year,
    month,
    addedRedDays,
    removedRedDays
  );

  const clampedStart = Math.max(1, Math.min(firstWorkday, calendarDays.length));
  const entries: WorklogEntry[] = [];
  let cumulativeHours = 0;
  let maxPossibleHours = 0;
  let skippedHolidayCount = 0;
  let skippedTimetableCount = 0;

  for (const dayInfo of calendarDays) {
    if (dayInfo.day < clampedStart) {
      continue;
    }

    if (dayInfo.isRedDay) {
      if (!dayInfo.isWeekend) {
        skippedHolidayCount += 1;
      }
      continue;
    }

    const weekdayKey = dayInfo.dayOfWeek as WeekdayKey;
    const availability = timetable[weekdayKey] ?? {
      morningBusy: false,
      afternoonBusy: false,
    };

    const baseShift = evaluateShift(availability);
    if (!baseShift) {
      skippedTimetableCount += 1;
      continue;
    }

    maxPossibleHours += baseShift.hours;

    // 若已達目標時數則不再登記後續日期（但仍持續累加 maxPossibleHours 供介面參考）
    if (normalizedTarget !== null && cumulativeHours >= normalizedTarget) {
      continue;
    }

    const remaining =
      normalizedTarget !== null
        ? normalizedTarget - cumulativeHours
        : baseShift.hours;

    const finalShift = trimShiftToHours(baseShift, remaining);
    cumulativeHours += finalShift.hours;

    entries.push({
      dateKey: dayInfo.dateKey,
      year,
      month,
      day: dayInfo.day,
      dayOfWeek: weekdayKey,
      dateDisplay: formatDateDisplay(month, dayInfo.day),
      weekdayDisplay: formatWeekdayDisplay(dayInfo.dayOfWeek),
      timeRange: finalShift.timeRange,
      hours: finalShift.hours,
      cumulativeHours,
      description: finalShift.description,
      shiftType: finalShift.shiftType,
      isTrimmed: finalShift.isTrimmed,
    });
  }

  const shortfallHours =
    normalizedTarget !== null
      ? Math.max(0, normalizedTarget - cumulativeHours)
      : 0;

  return {
    entries,
    totalHours: cumulativeHours,
    targetHours: normalizedTarget,
    shortfallHours,
    reachedTarget:
      normalizedTarget !== null && cumulativeHours === normalizedTarget,
    maxPossibleHours,
    totalDataRows: Math.max(MIN_TEMPLATE_ROWS, entries.length),
    skippedHolidayCount,
    skippedTimetableCount,
  };
}

/**
 * 產生乾淨的 Excel 匯出檔名
 */
export function buildExportFilename(
  year: number,
  month: number,
  name: string
): string {
  const safeName = name
    .trim()
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "_");
  const mm = String(month).padStart(2, "0");
  return `${year}年${mm}月_工作日誌_${safeName || "未命名"}.xlsx`;
}

/**
 * 產生列印／匯出 PDF 預設檔名（瀏覽器取用 document.title）：名字-mm月份工讀日誌
 */
export function buildPrintDocumentTitle(name: string, month: number): string {
  const safeName = name
    .trim()
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, "_");
  const mm = String(month).padStart(2, "0");
  return `${safeName || "未命名"}-${mm}月份工讀日誌`;
}
