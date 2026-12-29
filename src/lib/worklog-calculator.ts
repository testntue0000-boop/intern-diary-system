import { getBuiltInHolidayName } from "./taiwan-holidays";
import type {
  CalendarDayInfo,
  DayAvailability,
  ShiftSegment,
  ShiftType,
  WeekdayKey,
  WeeklyTimetable,
  WorklogConfig,
  WorklogEntry,
  WorklogResult,
} from "./types";

export const MIN_TEMPLATE_ROWS = 20;
export const MAX_DAILY_HOURS = 8;
export const MAX_WEEKLY_HOURS = 40;

export const WEEKDAY_CHINESE: Record<number, string> = {
  0: "日",
  1: "一",
  2: "二",
  3: "三",
  4: "四",
  5: "五",
  6: "六",
};

export const LUNCH_MEAL_DESCRIPTION = "協助計畫事項（12:00 - 13:00 用餐）";
export const DINNER_MEAL_DESCRIPTION = "協助計畫事項（17:00 - 18:00 用餐）";
export const NO_MEAL_DESCRIPTION = "協助計畫事項";

export function createEmptyTimetable(): WeeklyTimetable {
  return {
    1: { morningBusy: false, afternoonBusy: false, eveningBusy: false },
    2: { morningBusy: false, afternoonBusy: false, eveningBusy: false },
    3: { morningBusy: false, afternoonBusy: false, eveningBusy: false },
    4: { morningBusy: false, afternoonBusy: false, eveningBusy: false },
    5: { morningBusy: false, afternoonBusy: false, eveningBusy: false },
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

/**
 * 取得以週一為起點的該週鍵值（YYYY-MM-DD），用於確保每週累計工時不超過 40 小時
 */
function getWeekKey(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  const dow = date.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  date.setUTCDate(date.getUTCDate() + diffToMonday);
  return formatDateKey(
    date.getUTCFullYear(),
    date.getUTCMonth() + 1,
    date.getUTCDate()
  );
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
 * 根據單日三時段課表（早 08-12 / 午 13-17 / 晚 18-22）計算該日排班段落（0、1 或 2 列，單日上限 8 小時）：
 * - 都不勾選 或 只勾晚上有課 -> 1 列：8:00 - 17:00（8h，12:00 - 13:00 用餐）
 * - 只勾早上有課 -> 1 列：13:00 - 22:00（8h，17:00 - 18:00 用餐）
 * - 只勾下午有課 -> 2 列：8:00 - 12:00（4h）＋ 18:00 - 22:00（4h），合計 8h（皆不需用餐註記）
 * - 勾選兩格（剩單一時段）-> 1 列：對應 4h 時段（不需用餐註記）
 * - 三格皆勾選 -> 空陣列（略過不填該日）
 */
export function evaluateDayShifts(
  availability: DayAvailability
): ShiftSegment[] {
  const { morningBusy, afternoonBusy, eveningBusy } = availability;

  // 三格皆有課 -> 不填該日
  if (morningBusy && afternoonBusy && eveningBusy) {
    return [];
  }

  // 早、午皆空（不論晚上有沒有課，一天上限 8 小時，優先排早＋午）
  if (!morningBusy && !afternoonBusy) {
    return [
      {
        timeRange: "8:00 - 17:00",
        hours: 8,
        description: LUNCH_MEAL_DESCRIPTION,
        shiftType: "morning-afternoon",
      },
    ];
  }

  // 只勾早上有課（午、晚皆空）-> 排午＋晚 8 小時（17:00 - 18:00 用餐）
  if (morningBusy && !afternoonBusy && !eveningBusy) {
    return [
      {
        timeRange: "13:00 - 22:00",
        hours: 8,
        description: DINNER_MEAL_DESCRIPTION,
        shiftType: "afternoon-evening",
      },
    ];
  }

  // 只勾下午有課（早、晚皆空）-> 同日拆成兩列，各 4h（不需用餐註記）
  if (!morningBusy && afternoonBusy && !eveningBusy) {
    return [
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
    ];
  }

  // 僅早上可排（勾午＋晚）
  if (!morningBusy && afternoonBusy && eveningBusy) {
    return [
      {
        timeRange: "8:00 - 12:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "morning-only",
      },
    ];
  }

  // 僅下午可排（勾早＋晚）
  if (morningBusy && !afternoonBusy && eveningBusy) {
    return [
      {
        timeRange: "13:00 - 17:00",
        hours: 4,
        description: NO_MEAL_DESCRIPTION,
        shiftType: "afternoon-only",
      },
    ];
  }

  // 僅晚上可排（勾早＋午）
  return [
    {
      timeRange: "18:00 - 22:00",
      hours: 4,
      description: NO_MEAL_DESCRIPTION,
      shiftType: "evening-only",
    },
  ];
}

/**
 * 將單一排班段落縮短為指定的正整數時數（1 <= requestedHours < segment.hours），剛好湊滿目標時數：
 * - morning-afternoon (原 8h, 8:00 - 17:00, 午休 12:00 - 13:00):
 *   - 5~7h: 8:00 - (9 + h):00，附 12:00 - 13:00 用餐註記
 *   - 1~4h: 8:00 - (8 + h):00，不需用餐註記
 * - afternoon-evening (原 8h, 13:00 - 22:00, 晚餐 17:00 - 18:00):
 *   - 5~7h: 13:00 - (14 + h):00，附 17:00 - 18:00 用餐註記
 *   - 1~4h: 13:00 - (13 + h):00，不需用餐註記
 * - morning-only (原 4h, 8:00 - 12:00): 8:00 - (8 + h):00
 * - afternoon-only (原 4h, 13:00 - 17:00): 13:00 - (13 + h):00
 * - evening-only (原 4h, 18:00 - 22:00): 18:00 - (18 + h):00
 */
export function trimShiftToHours(
  segment: ShiftSegment,
  requestedHours: number
): {
  timeRange: string;
  hours: number;
  description: string;
  shiftType: ShiftType;
  isTrimmed: boolean;
} {
  if (requestedHours >= segment.hours) {
    return { ...segment, isTrimmed: false };
  }

  const h = Math.max(1, Math.floor(requestedHours));

  if (segment.shiftType === "morning-afternoon") {
    if (h >= 5) {
      return {
        timeRange: `8:00 - ${9 + h}:00`,
        hours: h,
        description: LUNCH_MEAL_DESCRIPTION,
        shiftType: "morning-afternoon",
        isTrimmed: true,
      };
    }
    return {
      timeRange: `8:00 - ${8 + h}:00`,
      hours: h,
      description: NO_MEAL_DESCRIPTION,
      shiftType: "morning-afternoon",
      isTrimmed: true,
    };
  }

  if (segment.shiftType === "afternoon-evening") {
    if (h >= 5) {
      return {
        timeRange: `13:00 - ${14 + h}:00`,
        hours: h,
        description: DINNER_MEAL_DESCRIPTION,
        shiftType: "afternoon-evening",
        isTrimmed: true,
      };
    }
    return {
      timeRange: `13:00 - ${13 + h}:00`,
      hours: h,
      description: NO_MEAL_DESCRIPTION,
      shiftType: "afternoon-evening",
      isTrimmed: true,
    };
  }

  if (segment.shiftType === "morning-only") {
    return {
      timeRange: `8:00 - ${8 + h}:00`,
      hours: h,
      description: NO_MEAL_DESCRIPTION,
      shiftType: "morning-only",
      isTrimmed: true,
    };
  }

  if (segment.shiftType === "afternoon-only") {
    return {
      timeRange: `13:00 - ${13 + h}:00`,
      hours: h,
      description: NO_MEAL_DESCRIPTION,
      shiftType: "afternoon-only",
      isTrimmed: true,
    };
  }

  return {
    timeRange: `18:00 - ${18 + h}:00`,
    hours: h,
    description: NO_MEAL_DESCRIPTION,
    shiftType: "evening-only",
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
 * 依據完整設定產出當月工作日誌明細與統計（嚴格遵守單日 <= 8 小時、每週 <= 40 小時）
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
  const usedDates = new Set<string>();
  const weeklyHoursUsed = new Map<string, number>();
  const weeklyPossibleUsed = new Map<string, number>();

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
      eveningBusy: false,
    };

    const segments = evaluateDayShifts(availability);
    if (segments.length === 0) {
      skippedTimetableCount += 1;
      continue;
    }

    const weekKey = getWeekKey(year, month, dayInfo.day);
    let dailyPossibleUsed = 0;
    let dailyActualUsed = 0;

    segments.forEach((segment, segIdx) => {
      // 計算本月理論可排上限（同樣受單日 8h、每週 40h 上限保護）
      const weekPossibleLeft =
        MAX_WEEKLY_HOURS - (weeklyPossibleUsed.get(weekKey) ?? 0);
      const dayPossibleLeft = MAX_DAILY_HOURS - dailyPossibleUsed;
      const possibleAdd = Math.min(
        segment.hours,
        Math.max(0, dayPossibleLeft),
        Math.max(0, weekPossibleLeft)
      );
      if (possibleAdd > 0) {
        dailyPossibleUsed += possibleAdd;
        weeklyPossibleUsed.set(
          weekKey,
          (weeklyPossibleUsed.get(weekKey) ?? 0) + possibleAdd
        );
        maxPossibleHours += possibleAdd;
      }

      // 若已達目標時數則不再登記後續段落
      if (normalizedTarget !== null && cumulativeHours >= normalizedTarget) {
        return;
      }

      const weekLeft = MAX_WEEKLY_HOURS - (weeklyHoursUsed.get(weekKey) ?? 0);
      const dayLeft = MAX_DAILY_HOURS - dailyActualUsed;
      const targetLeft =
        normalizedTarget !== null
          ? normalizedTarget - cumulativeHours
          : segment.hours;

      const allowedHours = Math.min(
        segment.hours,
        dayLeft,
        weekLeft,
        targetLeft
      );

      if (allowedHours <= 0) {
        return;
      }

      const finalShift = trimShiftToHours(segment, allowedHours);
      cumulativeHours += finalShift.hours;
      dailyActualUsed += finalShift.hours;
      weeklyHoursUsed.set(
        weekKey,
        (weeklyHoursUsed.get(weekKey) ?? 0) + finalShift.hours
      );
      usedDates.add(dayInfo.dateKey);

      entries.push({
        entryId: `${dayInfo.dateKey}-${segIdx}`,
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
    });
  }

  const shortfallHours =
    normalizedTarget !== null
      ? Math.max(0, normalizedTarget - cumulativeHours)
      : 0;

  return {
    entries,
    workdayCount: usedDates.size,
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
