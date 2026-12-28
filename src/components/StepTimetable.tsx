"use client";

import { Check, Coffee, Eraser } from "lucide-react";
import type { WeekdayKey, WeeklyTimetable } from "@/lib/types";
import { evaluateShift } from "@/lib/worklog-calculator";

interface StepTimetableProps {
  timetable: WeeklyTimetable;
  onToggleSlot: (day: WeekdayKey, slot: "morningBusy" | "afternoonBusy") => void;
  onClearTimetable: () => void;
}

const WEEKDAYS: { key: WeekdayKey; label: string }[] = [
  { key: 1, label: "週一" },
  { key: 2, label: "週二" },
  { key: 3, label: "週三" },
  { key: 4, label: "週四" },
  { key: 5, label: "週五" },
];

export function StepTimetable({
  timetable,
  onToggleSlot,
  onClearTimetable,
}: StepTimetableProps) {
  const hasAnyChecked = WEEKDAYS.some(
    ({ key }) => timetable[key].morningBusy || timetable[key].afternoonBusy
  );

  return (
    <section aria-labelledby="step-3-heading" className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-serif-instrument italic text-sm tracking-wide text-white/65">
            Step 03 — Weekly Schedule
          </p>
          <h2
            id="step-3-heading"
            className="text-xl font-semibold tracking-tight text-white mt-0.5 text-aura-sm"
          >
            勾選每週有課時段
          </h2>
          <p className="text-xs sm:text-sm text-white/65 mt-1">
            請勾選<strong className="text-white">不能上班（有課）</strong>的格子，每週課表將自動套用至整個月。
          </p>
        </div>

        {hasAnyChecked && (
          <button
            type="button"
            onClick={onClearTimetable}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/25 bg-white/[0.08] text-xs font-medium text-white/85 hover:bg-white/16 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>清除課表</span>
          </button>
        )}
      </div>

      {/* 課表主表格 */}
      <div className="rounded-3xl border border-white/15 bg-white/[0.04] overflow-hidden">
        <table className="w-full border-collapse table-fixed">
          <thead>
            <tr className="border-b border-white/12 bg-white/[0.05]">
              <th className="w-[54px] sm:w-[78px] px-2 py-2.5 text-left text-[11px] sm:text-xs font-medium text-white/60">
                時段
              </th>
              {WEEKDAYS.map((wd) => (
                <th
                  key={wd.key}
                  className="px-1 py-2.5 text-center text-[11px] sm:text-xs font-semibold text-white"
                >
                  {wd.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {/* 早上 */}
            <tr className="border-b border-white/10">
              <td className="px-2 py-2 align-middle">
                <div className="text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap">
                  早上
                </div>
                <div className="text-[9px] sm:text-[10px] text-white/45 tabular-nums leading-tight">
                  09-12
                </div>
              </td>
              {WEEKDAYS.map((wd) => {
                const busy = timetable[wd.key].morningBusy;
                return (
                  <td key={wd.key} className="p-1 sm:p-1.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={busy}
                      aria-label={`${wd.label}早上有課`}
                      onClick={() => onToggleSlot(wd.key, "morningBusy")}
                      className={[
                        "w-full h-13 sm:h-14 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer select-none",
                        busy
                          ? "bg-white border-white text-black"
                          : "bg-white/[0.05] border-white/15 text-white/65 hover:border-white/50 hover:text-white hover:bg-white/10",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center border",
                          busy
                            ? "bg-black border-black text-white"
                            : "bg-transparent border-white/35",
                        ].join(" ")}
                      >
                        {busy && (
                          <Check
                            className="w-2.5 h-2.5 sm:w-3 sm:h-3"
                            strokeWidth={3}
                          />
                        )}
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">
                        {busy ? "有課" : "可排"}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>

            {/* 中午午休時間（分隔列、不可勾選） */}
            <tr className="border-b border-white/10 bg-white/[0.04]">
              <td className="px-2 py-2 align-middle">
                <div className="text-[11px] sm:text-xs font-medium text-white/55 whitespace-nowrap">
                  午休
                </div>
              </td>
              <td colSpan={5} className="px-2 py-2 text-center">
                <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-white/50">
                  <Coffee className="w-3.5 h-3.5 shrink-0" />
                  <span>中午午休時間（12:00 - 13:00 · 免勾選）</span>
                </div>
              </td>
            </tr>

            {/* 下午 */}
            <tr className="border-b border-white/10">
              <td className="px-2 py-2 align-middle">
                <div className="text-[11px] sm:text-xs font-semibold text-white whitespace-nowrap">
                  下午
                </div>
                <div className="text-[9px] sm:text-[10px] text-white/45 tabular-nums leading-tight">
                  13:00起
                </div>
              </td>
              {WEEKDAYS.map((wd) => {
                const busy = timetable[wd.key].afternoonBusy;
                return (
                  <td key={wd.key} className="p-1 sm:p-1.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={busy}
                      aria-label={`${wd.label}下午有課`}
                      onClick={() => onToggleSlot(wd.key, "afternoonBusy")}
                      className={[
                        "w-full h-13 sm:h-14 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer select-none",
                        busy
                          ? "bg-white border-white text-black"
                          : "bg-white/[0.05] border-white/15 text-white/65 hover:border-white/50 hover:text-white hover:bg-white/10",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center border",
                          busy
                            ? "bg-black border-black text-white"
                            : "bg-transparent border-white/35",
                        ].join(" ")}
                      >
                        {busy && (
                          <Check
                            className="w-2.5 h-2.5 sm:w-3 sm:h-3"
                            strokeWidth={3}
                          />
                        )}
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-semibold leading-none whitespace-nowrap">
                        {busy ? "有課" : "可排"}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>

            {/* 每日結果預覽 */}
            <tr className="bg-white/[0.02]">
              <td className="px-2 py-2.5 text-[10px] sm:text-[11px] font-medium text-white/55 whitespace-nowrap">
                排班
              </td>
              {WEEKDAYS.map((wd) => {
                const shift = evaluateShift(timetable[wd.key]);
                return (
                  <td
                    key={wd.key}
                    className="px-0.5 sm:px-1 py-2.5 text-center align-middle"
                  >
                    {shift ? (
                      <div className="space-y-0.5">
                        <div className="text-[11px] sm:text-xs font-semibold text-white tabular-nums whitespace-nowrap">
                          {shift.hours} 小時
                        </div>
                        <div className="text-[9px] sm:text-[10px] text-white/45 tabular-nums leading-tight hidden sm:block">
                          {shift.timeRange.replace(" - ", "-")}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] sm:text-[11px] font-medium text-white/45 line-through whitespace-nowrap">
                        不登記
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* 填寫規則摘要 */}
      <div className="rounded-3xl border border-white/12 bg-white/[0.04] px-4 py-3 text-xs text-white/70 space-y-1">
        <p className="font-semibold text-white/90">自動填表規則：</p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] list-disc list-inside text-white/60">
          <li>整天未勾選：9:00 - 18:00（8h，含 12:00-13:00 用餐）</li>
          <li>早上勾選：13:00 - 19:00（5h，含 17:00-18:00 用餐）</li>
          <li>下午勾選：9:00 - 12:00（3h）</li>
          <li>整天皆勾選：略過不填該日</li>
        </ul>
      </div>
    </section>
  );
}
