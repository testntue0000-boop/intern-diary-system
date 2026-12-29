"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Printer,
} from "lucide-react";
import { StepBasicInfo } from "@/components/StepBasicInfo";
import { StepDateAndHolidays } from "@/components/StepDateAndHolidays";
import { StepIndicator, type WizardStep } from "@/components/StepIndicator";
import { StepTimetable } from "@/components/StepTimetable";
import { WorklogPreview } from "@/components/WorklogPreview";
import { downloadWorklogXlsx } from "@/lib/excel-exporter";
import type {
  CalendarDayInfo,
  TimetableSlotKey,
  WeekdayKey,
  WeeklyTimetable,
  WorklogConfig,
} from "@/lib/types";
import {
  buildPrintDocumentTitle,
  createEmptyTimetable,
  generateWorklog,
  getFirstWorkdayOfMonth,
  getMonthCalendarDays,
  parseTargetHours,
} from "@/lib/worklog-calculator";

const DEFAULT_PAGE_TITLE = "工作日誌產生系統｜國立臺北教育大學 資訊科學系";
const FALLBACK_YEAR = 2026;
const FALLBACK_MONTH = 12;

export default function HomePage() {
  const [step, setStep] = useState<WizardStep>(1);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [targetHoursInput, setTargetHoursInput] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [targetHoursError, setTargetHoursError] = useState<string | null>(null);

  const [year, setYear] = useState<number>(FALLBACK_YEAR);
  const [month, setMonth] = useState<number>(FALLBACK_MONTH);
  const [addedRedDays, setAddedRedDays] = useState<string[]>([]);
  const [removedRedDays, setRemovedRedDays] = useState<string[]>([]);
  const [firstWorkday, setFirstWorkday] = useState<number>(() =>
    getFirstWorkdayOfMonth(FALLBACK_YEAR, FALLBACK_MONTH)
  );
  const [timetable, setTimetable] = useState<WeeklyTimetable>(() =>
    createEmptyTimetable()
  );

  // 掛載後同步至使用者瀏覽器當地年月，避免 Vercel 靜態預渲染跨月時發生 Hydration 不一致
  useEffect(() => {
    const now = new Date();
    const localYear = now.getFullYear();
    const localMonth = now.getMonth() + 1;
    if (localYear !== FALLBACK_YEAR || localMonth !== FALLBACK_MONTH) {
      setYear(localYear);
      setMonth(localMonth);
      setFirstWorkday(getFirstWorkdayOfMonth(localYear, localMonth));
    }
  }, []);

  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const targetHoursInputRef = useRef<HTMLInputElement | null>(null);

  // 監聽瀏覽器列印事件（支援直接按 Cmd+P / Ctrl+P），自動套用「名字-mm月份工讀日誌」作為 PDF 檔名
  useEffect(() => {
    const handleBeforePrint = () => {
      if (name.trim()) {
        document.title = buildPrintDocumentTitle(name, month);
      }
    };
    const handleAfterPrint = () => {
      document.title = DEFAULT_PAGE_TITLE;
    };
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [name, month]);

  const parsedTargetHours = useMemo(
    () => parseTargetHours(targetHoursInput),
    [targetHoursInput]
  );

  const calendarDays = useMemo(
    () => getMonthCalendarDays(year, month, addedRedDays, removedRedDays),
    [year, month, addedRedDays, removedRedDays]
  );

  const defaultFirstWorkday = useMemo(
    () => getFirstWorkdayOfMonth(year, month, addedRedDays, removedRedDays),
    [year, month, addedRedDays, removedRedDays]
  );

  const config: WorklogConfig = useMemo(
    () => ({
      name,
      department,
      targetHours: parsedTargetHours,
      year,
      month,
      firstWorkday,
      timetable,
      addedRedDays,
      removedRedDays,
    }),
    [
      name,
      department,
      parsedTargetHours,
      year,
      month,
      firstWorkday,
      timetable,
      addedRedDays,
      removedRedDays,
    ]
  );

  const result = useMemo(() => generateWorklog(config), [config]);

  const monthPrefix = `${year}-${String(month).padStart(2, "0")}-`;
  const hasCustomRedDayEdits =
    addedRedDays.some((d) => d.startsWith(monthPrefix)) ||
    removedRedDays.some((d) => d.startsWith(monthPrefix));

  const nameValid = name.trim().length > 0;
  const targetHoursValid = parsedTargetHours !== null;
  const step1Valid = nameValid && targetHoursValid;

  function validateStep1(): boolean {
    let ok = true;
    let firstInvalidTarget: "name" | "hours" | null = null;

    if (!name.trim()) {
      setNameError("請輸入姓名（姓名不可留空）");
      ok = false;
      firstInvalidTarget = "name";
    } else {
      setNameError(null);
    }

    if (parsedTargetHours === null) {
      setTargetHoursError("請輸入本月目標時數（正整數小時，至少 1 小時）");
      ok = false;
      if (!firstInvalidTarget) firstInvalidTarget = "hours";
    } else {
      setTargetHoursError(null);
    }

    if (!ok) {
      setStep(1);
      setTimeout(() => {
        if (firstInvalidTarget === "name") {
          nameInputRef.current?.focus();
        } else {
          targetHoursInputRef.current?.focus();
        }
      }, 20);
    }
    return ok;
  }

  function handleNameChange(value: string) {
    setName(value);
    if (nameError && value.trim().length > 0) {
      setNameError(null);
    }
    setExportNotice(null);
  }

  function handleTargetHoursChange(value: string) {
    setTargetHoursInput(value);
    if (targetHoursError && parseTargetHours(value) !== null) {
      setTargetHoursError(null);
    }
    setExportNotice(null);
  }

  function handleYearChange(nextYear: number) {
    setYear(nextYear);
    setFirstWorkday(
      getFirstWorkdayOfMonth(nextYear, month, addedRedDays, removedRedDays)
    );
    setExportNotice(null);
  }

  function handleMonthChange(nextMonth: number) {
    setMonth(nextMonth);
    setFirstWorkday(
      getFirstWorkdayOfMonth(year, nextMonth, addedRedDays, removedRedDays)
    );
    setExportNotice(null);
  }

  function handleToggleRedDay(dayInfo: CalendarDayInfo) {
    if (dayInfo.isWeekend) return;

    const { dateKey, builtInHolidayName, isRedDay } = dayInfo;
    let nextAdded = addedRedDays;
    let nextRemoved = removedRedDays;

    if (builtInHolidayName !== null) {
      if (isRedDay) {
        nextRemoved = [...removedRedDays, dateKey];
      } else {
        nextRemoved = removedRedDays.filter((d) => d !== dateKey);
      }
    } else {
      if (isRedDay) {
        nextAdded = addedRedDays.filter((d) => d !== dateKey);
      } else {
        nextAdded = [...addedRedDays, dateKey];
      }
    }

    const prevDefault = getFirstWorkdayOfMonth(
      year,
      month,
      addedRedDays,
      removedRedDays
    );
    const nextDefault = getFirstWorkdayOfMonth(
      year,
      month,
      nextAdded,
      nextRemoved
    );

    setAddedRedDays(nextAdded);
    setRemovedRedDays(nextRemoved);

    if (firstWorkday === prevDefault) {
      setFirstWorkday(nextDefault);
    }
    setExportNotice(null);
  }

  function handleResetRedDaysForMonth() {
    const nextAdded = addedRedDays.filter((d) => !d.startsWith(monthPrefix));
    const nextRemoved = removedRedDays.filter((d) => !d.startsWith(monthPrefix));
    setAddedRedDays(nextAdded);
    setRemovedRedDays(nextRemoved);
    setFirstWorkday(getFirstWorkdayOfMonth(year, month, nextAdded, nextRemoved));
    setExportNotice(null);
  }

  function handleToggleSlot(day: WeekdayKey, slot: TimetableSlotKey) {
    setTimetable((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [slot]: !prev[day][slot],
      },
    }));
    setExportNotice(null);
  }

  function handleClearTimetable() {
    setTimetable(createEmptyTimetable());
    setExportNotice(null);
  }

  function handleSelectStep(targetStep: WizardStep) {
    if (targetStep > 1 && !validateStep1()) {
      return;
    }
    setStep(targetStep);
  }

  function handleNextStep() {
    if (step === 1) {
      if (!validateStep1()) return;
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  }

  function handlePrevStep() {
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  }

  async function handleDownloadExcel() {
    setExportError(null);
    setExportNotice(null);
    if (!validateStep1()) return;

    try {
      setIsExporting(true);
      const filename = await downloadWorklogXlsx(config, result);
      setExportNotice(`已下載 ${filename}`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "匯出 Excel 時發生錯誤，請稍後再試。"
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handlePrintPdf() {
    setExportError(null);
    if (!validateStep1()) return;
    document.title = buildPrintDocumentTitle(name, month);
    window.print();
  }

  return (
    <div className="print-shell min-h-screen relative text-white selection:bg-white selection:text-black flex flex-col">
      {/* 深海午夜藍動畫漸層背景（低明度高易讀，列印時自動隱藏） */}
      <div
        aria-hidden="true"
        className="no-print deep-blue-backdrop fixed inset-0 z-0 pointer-events-none overflow-hidden"
      >
        <div className="deep-blue-orb-a absolute -top-[22%] -left-[12%] w-[68vw] h-[68vw] max-w-[960px] max-h-[960px] rounded-full blur-3xl" />
        <div className="deep-blue-orb-b absolute -bottom-[26%] -right-[10%] w-[64vw] h-[64vw] max-w-[900px] max-h-[900px] rounded-full blur-3xl" />
        <div className="deep-blue-orb-c absolute top-[24%] left-[28%] w-[46vw] h-[46vw] max-w-[680px] max-h-[680px] rounded-full blur-3xl" />
      </div>

      {/* Observe Floating Liquid Glass Pill Navbar */}
      <header className="no-print relative z-20 px-4 sm:px-6 pt-5 pb-2">
        <nav
          aria-label="主導覽列"
          className="liquid-glass rounded-full max-w-[1380px] mx-auto pl-4 sm:pl-6 pr-1.5 py-1.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Observe-inspired Ring SVG Mark */}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="w-6 h-6 shrink-0 text-white"
            >
              <path
                d="M4.21 16.5 A9 9 0 0 1 16.5 4.21"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M16.5 4.21 A9 9 0 0 1 19.79 16.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray="2.4 2.3"
              />
              <path
                d="M19.79 16.5 A9 9 0 0 1 4.21 16.5"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray="0.01 4.7"
              />
              <circle cx="12" cy="12" r="2.5" fill="currentColor" />
            </svg>
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h1 className="text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap text-aura-sm">
                工讀生工作日誌
              </h1>
              <span className="hidden md:inline font-serif-instrument italic text-base text-white/65 whitespace-nowrap">
                NTUE CSIE
              </span>
              <span className="hidden lg:inline text-xs text-white/55 truncate">
                國立臺北教育大學 · 資訊科學系
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full text-white/85 hover:text-white hover:bg-white/10 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>列印 / PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full bg-white text-black hover:bg-white/90 hover:scale-[1.02] disabled:opacity-60 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>{isExporting ? "產出中…" : "下載 Excel"}</span>
            </button>
          </div>
        </nav>
      </header>

      {/* 主工作區 */}
      <main className="print-main relative z-10 flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6">
        <div className="print-grid grid grid-cols-1 lg:grid-cols-[minmax(0,470px)_minmax(0,1fr)] gap-6 items-start">
          {/* 左側：三步驟液態玻璃操作面板 */}
          <div className="no-print space-y-4">
            <StepIndicator
              currentStep={step}
              step1Valid={step1Valid}
              onSelectStep={handleSelectStep}
            />

            <div className="liquid-glass-surface rounded-[28px] p-5 sm:p-6 space-y-6">
              {step === 1 && (
                <StepBasicInfo
                  name={name}
                  department={department}
                  targetHoursInput={targetHoursInput}
                  nameError={nameError}
                  targetHoursError={targetHoursError}
                  nameInputRef={nameInputRef}
                  targetHoursInputRef={targetHoursInputRef}
                  onNameChange={handleNameChange}
                  onDepartmentChange={setDepartment}
                  onTargetHoursChange={handleTargetHoursChange}
                />
              )}

              {step === 2 && (
                <StepDateAndHolidays
                  year={year}
                  month={month}
                  firstWorkday={firstWorkday}
                  defaultFirstWorkday={defaultFirstWorkday}
                  calendarDays={calendarDays}
                  hasCustomRedDayEdits={hasCustomRedDayEdits}
                  onYearChange={handleYearChange}
                  onMonthChange={handleMonthChange}
                  onFirstWorkdayChange={setFirstWorkday}
                  onToggleRedDay={handleToggleRedDay}
                  onResetRedDaysForMonth={handleResetRedDaysForMonth}
                />
              )}

              {step === 3 && (
                <StepTimetable
                  timetable={timetable}
                  onToggleSlot={handleToggleSlot}
                  onClearTimetable={handleClearTimetable}
                />
              )}

              {/* 步驟切換按鈕列 */}
              <div className="pt-4 border-t border-white/12 flex items-center justify-between gap-3">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handlePrevStep}
                    className="liquid-glass inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-medium text-white/85 hover:text-white hover:!bg-white/12 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>上一步</span>
                  </button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-black hover:bg-white/90 hover:scale-[1.02] text-sm font-medium cursor-pointer whitespace-nowrap"
                  >
                    <span>下一步</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleDownloadExcel}
                    disabled={isExporting}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-black hover:bg-white/90 hover:scale-[1.02] disabled:opacity-60 text-sm font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isExporting ? "產出中…" : "一鍵產出工作日誌 (.xlsx)"}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* 匯出結果提示 */}
            {exportNotice && (
              <div
                role="status"
                className="liquid-glass-surface rounded-full px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-white"
              >
                <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                <span className="break-all">{exportNotice}</span>
              </div>
            )}

            {exportError && (
              <div
                role="alert"
                className="liquid-glass-surface rounded-full px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-white"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-white" />
                <span>{exportError}</span>
              </div>
            )}
          </div>

          {/* 右側：統計膠囊與即時 A4 表單預覽（列印時僅輸出此處表單） */}
          <div className="print-only-container min-w-0 space-y-3.5">
            {/* 即時統計摘要（Liquid Glass KPI Cards） */}
            <div className="no-print grid grid-cols-3 gap-2.5">
              <div className="liquid-glass-surface rounded-3xl px-4 py-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-white/55">
                    登記工作日
                  </span>
                  {result.entries.length > result.workdayCount && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/12 text-white/80 whitespace-nowrap tabular-nums">
                      共 {result.entries.length} 筆
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-serif-instrument text-3xl leading-none text-white tabular-nums">
                    {result.workdayCount}
                  </span>
                  <span className="text-xs text-white/55">天</span>
                </div>
              </div>

              <div className="liquid-glass-surface rounded-3xl px-4 py-3">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-white/55 truncate">
                    累計 / 目標時數
                  </span>
                  {result.reachedTarget && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-black whitespace-nowrap">
                      已達標
                    </span>
                  )}
                  {result.shortfallHours > 0 && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/15 text-white border border-white/35 whitespace-nowrap">
                      差 {result.shortfallHours}h
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-serif-instrument text-3xl leading-none text-white tabular-nums">
                    {result.totalHours}
                  </span>
                  {parsedTargetHours !== null ? (
                    <span className="text-xs text-white/55 tabular-nums">
                      / {parsedTargetHours} 小時
                    </span>
                  ) : (
                    <span className="text-xs text-white/55">小時</span>
                  )}
                </div>
              </div>

              <div className="liquid-glass-surface rounded-3xl px-4 py-3">
                <div className="text-[11px] font-medium text-white/55">
                  表單資料列
                </div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="font-serif-instrument text-3xl leading-none text-white tabular-nums">
                    {result.totalDataRows}
                  </span>
                  <span className="text-xs text-white/55">列</span>
                </div>
              </div>
            </div>

            {result.shortfallHours > 0 && parsedTargetHours !== null && (
              <div
                role="status"
                className="no-print liquid-glass-surface rounded-full px-4 py-2.5 text-xs text-white flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-white" />
                <span>
                  本月依目前第一天上班日、紅字與課表設定，最多可排{" "}
                  <strong>{result.maxPossibleHours} 小時</strong>，距離目標{" "}
                  <strong>{parsedTargetHours} 小時</strong> 尚差{" "}
                  <strong>{result.shortfallHours} 小時</strong>。
                </span>
              </div>
            )}

            {result.entries.length === 0 && (
              <div className="no-print liquid-glass-surface rounded-full px-4 py-2.5 text-xs text-white/85 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-white" />
                <span>
                  目前設定下沒有可登記的工作日（請檢查第一天上班日、紅字設定或每週課表是否整天皆有課）。
                </span>
              </div>
            )}

            {/* 即時 A4 表單預覽（外框採 Liquid Glass 裱框，內頁維持標準白紙黑字確保列印還原） */}
            <div className="liquid-glass-surface rounded-[28px] p-3 sm:p-4 overflow-x-auto print-only-container">
              <div className="print-min-reset min-w-[660px] print:min-w-0">
                <WorklogPreview config={config} result={result} />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
