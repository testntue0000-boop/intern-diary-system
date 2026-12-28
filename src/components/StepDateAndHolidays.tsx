"use client";

import { CalendarDays, Info, RotateCcw } from "lucide-react";
import { hasOfficialHolidayCalendar } from "@/lib/taiwan-holidays";
import type { CalendarDayInfo } from "@/lib/types";
import { WEEKDAY_CHINESE } from "@/lib/worklog-calculator";

interface StepDateAndHolidaysProps {
  year: number;
  month: number;
  firstWorkday: number;
  defaultFirstWorkday: number;
  calendarDays: CalendarDayInfo[];
  hasCustomRedDayEdits: boolean;
  onYearChange: (year: number) => void;
  onMonthChange: (month: number) => void;
  onFirstWorkdayChange: (day: number) => void;
  onToggleRedDay: (dayInfo: CalendarDayInfo) => void;
  onResetRedDaysForMonth: () => void;
}

const YEAR_OPTIONS = [2024, 2025, 2026, 2027, 2028, 2029, 2030];
const MONTH_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const WEEKDAY_HEADERS = ["日", "一", "二", "三", "四", "五", "六"];

export function StepDateAndHolidays({
  year,
  month,
  firstWorkday,
  defaultFirstWorkday,
  calendarDays,
  hasCustomRedDayEdits,
  onYearChange,
  onMonthChange,
  onFirstWorkdayChange,
  onToggleRedDay,
  onResetRedDaysForMonth,
}: StepDateAndHolidaysProps) {
  const isOfficialYear = hasOfficialHolidayCalendar(year);
  const firstDayOffset = calendarDays[0]?.dayOfWeek ?? 0;
  const selectedFirstDayInfo = calendarDays.find((d) => d.day === firstWorkday);
  const holidaysInMonth = calendarDays.filter(
    (d) => !d.isWeekend && (d.isRedDay || d.builtInHolidayName !== null)
  );

  return (
    <section aria-labelledby="step-2-heading" className="space-y-5">
      <div>
        <p className="font-serif-instrument italic text-sm tracking-wide text-white/65">
          Step 02 — Calendar &amp; Holidays
        </p>
        <h2
          id="step-2-heading"
          className="text-xl font-semibold tracking-tight text-white mt-0.5 text-aura-sm"
        >
          選擇年月、第一天上班日與紅字
        </h2>
        <p className="text-xs sm:text-sm text-white/65 mt-1">
          系統將從第一天上班日起算至月底，自動排除週休二日與國定假日（紅字）。
        </p>
      </div>

      {/* 年份、月份選擇 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="select-year"
            className="block text-xs font-medium text-white/80 mb-1.5"
          >
            年份
          </label>
          <select
            id="select-year"
            value={year}
            onChange={(e) => onYearChange(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-full border border-white/20 hover:border-white/45 focus:border-white/80 bg-white/[0.06] text-sm text-white tabular-nums outline-none"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y} className="bg-neutral-950 text-white">
                {y} 年（民國 {y - 1911} 年）
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="select-month"
            className="block text-xs font-medium text-white/80 mb-1.5"
          >
            月份
          </label>
          <select
            id="select-month"
            value={month}
            onChange={(e) => onMonthChange(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-full border border-white/20 hover:border-white/45 focus:border-white/80 bg-white/[0.06] text-sm text-white tabular-nums outline-none"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m} value={m} className="bg-neutral-950 text-white">
                {m} 月
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 第一天上班日 */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="select-first-workday"
            className="flex items-center gap-1.5 text-xs font-medium text-white/80"
          >
            <CalendarDays className="w-3.5 h-3.5 text-white/70" />
            <span>第一天上班日</span>
          </label>
          {firstWorkday !== defaultFirstWorkday && (
            <button
              type="button"
              onClick={() => onFirstWorkdayChange(defaultFirstWorkday)}
              className="text-xs font-medium text-white/80 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              重設為當月首日（{month}月{defaultFirstWorkday}日）
            </button>
          )}
        </div>
        <select
          id="select-first-workday"
          value={firstWorkday}
          onChange={(e) => onFirstWorkdayChange(Number(e.target.value))}
          className="w-full px-3.5 py-2.5 rounded-full border border-white/20 hover:border-white/45 focus:border-white/80 bg-white/[0.06] text-sm text-white tabular-nums outline-none"
        >
          {calendarDays.map((d) => {
            const label = `${month}月${d.day}日 (${WEEKDAY_CHINESE[d.dayOfWeek]})`;
            const suffix = d.isRedDay
              ? ` — 紅字${d.builtInHolidayName ? `：${d.builtInHolidayName}` : d.isWeekend ? "（週末）" : "（自訂）"}`
              : d.day === defaultFirstWorkday
                ? "（當月第一個工作日）"
                : "";
            return (
              <option
                key={d.dateKey}
                value={d.day}
                className="bg-neutral-950 text-white"
              >
                {label}
                {suffix}
              </option>
            );
          })}
        </select>
        {selectedFirstDayInfo?.isRedDay && (
          <p className="mt-2 text-xs text-white/80 bg-white/10 border border-white/25 rounded-full px-3 py-1.5">
            您選擇的日期為紅字，系統會自動跳過紅字並從之後第一個非紅字工作日開始登記。
          </p>
        )}
      </div>

      {/* 互動式當月紅字月曆 */}
      <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white">
              當月紅字行事曆（點擊平日可手動增減紅字）
            </h3>
            <p className="text-[11px] text-white/55 mt-0.5 flex items-center gap-1">
              <Info className="w-3 h-3 shrink-0" />
              <span>
                {isOfficialYear
                  ? `已載入 ${year} 年行政院人事行政總處辦公日曆表`
                  : `${year} 年已套用固定國定假日，農曆連假請點擊補標`}
              </span>
            </p>
          </div>
          {hasCustomRedDayEdits && (
            <button
              type="button"
              onClick={onResetRedDaysForMonth}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-white/25 bg-white/10 text-[11px] font-medium text-white hover:bg-white/20 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>恢復預設紅字</span>
            </button>
          )}
        </div>

        {/* 星期標題 */}
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {WEEKDAY_HEADERS.map((label, idx) => (
            <div
              key={label}
              className={[
                "text-[11px] font-medium py-1",
                idx === 0 || idx === 6 ? "text-white/40" : "text-white/75",
              ].join(" ")}
            >
              {label}
            </div>
          ))}

          {/* 空白補位 */}
          {Array.from({ length: firstDayOffset }).map((_, idx) => (
            <div key={`pad-${idx}`} aria-hidden="true" />
          ))}

          {/* 日期格子 */}
          {calendarDays.map((dayInfo) => {
            const isBeforeStart = dayInfo.day < firstWorkday;
            const isStartDay = dayInfo.day === firstWorkday;

            if (dayInfo.isWeekend) {
              return (
                <div
                  key={dayInfo.dateKey}
                  title={`${month}月${dayInfo.day}日 週末紅字（不登記）`}
                  className={[
                    "h-10 rounded-full flex flex-col items-center justify-center text-xs tabular-nums select-none",
                    "bg-white/[0.03] text-white/30",
                    isBeforeStart ? "opacity-45" : "",
                  ].join(" ")}
                >
                  <span>{dayInfo.day}</span>
                  <span className="text-[9px] leading-none mt-0.5">休</span>
                </div>
              );
            }

            const titleText = dayInfo.isRedDay
              ? `${month}月${dayInfo.day}日 紅字（${dayInfo.builtInHolidayName ?? "自訂紅字"}）— 點擊可取消紅字`
              : `${month}月${dayInfo.day}日 工作日 — 點擊可標記為紅字（不登記）`;

            return (
              <button
                key={dayInfo.dateKey}
                type="button"
                onClick={() => onToggleRedDay(dayInfo)}
                title={titleText}
                aria-pressed={dayInfo.isRedDay}
                className={[
                  "h-10 rounded-full border flex flex-col items-center justify-center text-xs tabular-nums cursor-pointer relative",
                  dayInfo.isRedDay
                    ? "bg-white text-black border-white font-semibold"
                    : "bg-white/[0.06] border-white/15 text-white/90 hover:border-white/55 hover:bg-white/12",
                  isStartDay
                    ? "ring-2 ring-white ring-offset-2 ring-offset-black"
                    : "",
                  isBeforeStart ? "opacity-35" : "",
                ].join(" ")}
              >
                <span className="leading-none">{dayInfo.day}</span>
                {dayInfo.isRedDay ? (
                  <span className="text-[8px] leading-none mt-0.5 truncate max-w-[85%]">
                    {dayInfo.isManuallyAdded
                      ? "自訂"
                      : dayInfo.builtInHolidayName?.slice(0, 3) ?? "紅字"}
                  </span>
                ) : isStartDay ? (
                  <span className="text-[8px] leading-none mt-0.5 text-white font-semibold">
                    首日
                  </span>
                ) : dayInfo.isManuallyRemoved ? (
                  <span className="text-[8px] leading-none mt-0.5 text-white/75">
                    上班
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* 圖例與本月平日國定假日列表 */}
        <div className="pt-2.5 border-t border-white/12 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-white/55">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white" />
            紅字（不登記）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-white bg-transparent" />
            第一天上班日
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-white/15 opacity-45" />
            首日前略過
          </span>
        </div>

        {holidaysInMonth.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {holidaysInMonth.map((h) => (
              <span
                key={h.dateKey}
                className={[
                  "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] border tabular-nums",
                  h.isRedDay
                    ? "bg-white text-black border-white font-medium"
                    : "bg-white/[0.05] border-white/20 text-white/45 line-through",
                ].join(" ")}
              >
                {month}/{h.day}{" "}
                {h.isManuallyAdded
                  ? "自訂紅字"
                  : h.builtInHolidayName ?? "紅字"}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
