export type WeekdayKey = 1 | 2 | 3 | 4 | 5;

export interface DayAvailability {
  /** true = 早上有課（不可排班） */
  morningBusy: boolean;
  /** true = 下午有課（不可排班） */
  afternoonBusy: boolean;
}

export type WeeklyTimetable = Record<WeekdayKey, DayAvailability>;

export interface WorklogConfig {
  /** 姓名（必填） */
  name: string;
  /** 學系／系所班級（可留空） */
  department: string;
  /** 本月目標時數上限（正整數小時；null 表示尚未填寫，預覽時暫不截斷） */
  targetHours: number | null;
  /** 西元年（例：2026） */
  year: number;
  /** 月份（1-12） */
  month: number;
  /** 第一天上班日（當月幾號，1-31） */
  firstWorkday: number;
  /** 每週固定課表（週一～週五） */
  timetable: WeeklyTimetable;
  /** 使用者手動新增的紅字日期（YYYY-MM-DD） */
  addedRedDays: string[];
  /** 使用者手動取消的內建國定假日（YYYY-MM-DD） */
  removedRedDays: string[];
}

export type ShiftType = "full" | "afternoon-only" | "morning-only";

export interface WorklogEntry {
  /** YYYY-MM-DD */
  dateKey: string;
  year: number;
  month: number;
  day: number;
  /** 1 (週一) .. 5 (週五) */
  dayOfWeek: WeekdayKey;
  /** A 欄顯示文字，如「12月1日」 */
  dateDisplay: string;
  /** B 欄顯示文字，如「(二)」 */
  weekdayDisplay: string;
  /** C 欄起訖時間，如「9:00 - 17:30」 */
  timeRange: string;
  /** D 欄工作時數（整數 1~8） */
  hours: number;
  /** E 欄累計時數 */
  cumulativeHours: number;
  /** G 欄工作事項 */
  description: string;
  shiftType: ShiftType;
  /** 是否因湊滿目標時數而縮短該日工時 */
  isTrimmed: boolean;
}

export interface WorklogResult {
  entries: WorklogEntry[];
  totalHours: number;
  targetHours: number | null;
  /** 若整月可排時數低於目標時數，記錄尚差幾小時 */
  shortfallHours: number;
  /** 是否剛好達到目標時數 */
  reachedTarget: boolean;
  /** 本月不限時數時最多可排的總時數 */
  maxPossibleHours: number;
  /** 至少 20 列；超過 20 筆則等於 entries.length */
  totalDataRows: number;
  skippedHolidayCount: number;
  skippedTimetableCount: number;
}

export interface CalendarDayInfo {
  dateKey: string;
  day: number;
  /** 0 (日) .. 6 (六) */
  dayOfWeek: number;
  isWeekend: boolean;
  builtInHolidayName: string | null;
  isManuallyAdded: boolean;
  isManuallyRemoved: boolean;
  /** 最終是否為紅字（不登記） */
  isRedDay: boolean;
}
