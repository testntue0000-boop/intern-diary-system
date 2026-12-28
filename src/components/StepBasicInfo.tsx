"use client";

import { AlertCircle, Clock, GraduationCap, User } from "lucide-react";
import type { RefObject } from "react";

interface StepBasicInfoProps {
  name: string;
  department: string;
  targetHoursInput: string;
  nameError: string | null;
  targetHoursError: string | null;
  nameInputRef: RefObject<HTMLInputElement | null>;
  targetHoursInputRef: RefObject<HTMLInputElement | null>;
  onNameChange: (value: string) => void;
  onDepartmentChange: (value: string) => void;
  onTargetHoursChange: (value: string) => void;
}

const PRESET_HOURS = [20, 30, 40, 50, 60, 80];

export function StepBasicInfo({
  name,
  department,
  targetHoursInput,
  nameError,
  targetHoursError,
  nameInputRef,
  targetHoursInputRef,
  onNameChange,
  onDepartmentChange,
  onTargetHoursChange,
}: StepBasicInfoProps) {
  return (
    <section aria-labelledby="step-1-heading" className="space-y-5">
      <div>
        <p className="font-serif-instrument italic text-sm tracking-wide text-white/65">
          Step 01 — Profile &amp; Target
        </p>
        <h2
          id="step-1-heading"
          className="text-xl font-semibold tracking-tight text-white mt-0.5 text-aura-sm"
        >
          輸入基本資料與目標時數
        </h2>
        <p className="text-xs sm:text-sm text-white/65 mt-1 leading-relaxed">
          姓名將自動寫入表單{" "}
          <code className="px-1.5 py-0.5 rounded-full bg-white/10 text-white/90 text-xs">
            C5
          </code>{" "}
          欄位，學系將填入「□系所班級：」後方。
        </p>
      </div>

      <div className="space-y-4">
        {/* 姓名（必填） */}
        <div>
          <label
            htmlFor="worker-name"
            className="flex items-center gap-1.5 text-sm font-medium text-white/90 mb-2"
          >
            <User className="w-4 h-4 text-white/70" />
            <span>姓名</span>
            <span className="text-white/55 text-xs font-normal">· 必填</span>
          </label>
          <input
            ref={nameInputRef}
            id="worker-name"
            type="text"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="請輸入真實姓名，例：王小明"
            autoComplete="name"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "worker-name-error" : undefined}
            className={[
              "w-full px-4 py-2.5 rounded-full border text-sm text-white placeholder:text-white/45 outline-none",
              nameError
                ? "bg-white/14 border-white/80"
                : "bg-white/[0.06] border-white/20 hover:border-white/40 focus:border-white/80 focus:bg-white/[0.09]",
            ].join(" ")}
          />
          {nameError && (
            <p
              id="worker-name-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-white bg-white/12 border border-white/35 rounded-full px-3 py-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-white" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        {/* 本月目標時數（必填，正整數） */}
        <div>
          <label
            htmlFor="target-hours"
            className="flex items-center gap-1.5 text-sm font-medium text-white/90 mb-2"
          >
            <Clock className="w-4 h-4 text-white/70" />
            <span>本月目標時數（小時）</span>
            <span className="text-white/55 text-xs font-normal">· 必填</span>
          </label>
          <div className="relative">
            <input
              ref={targetHoursInputRef}
              id="target-hours"
              type="text"
              inputMode="numeric"
              value={targetHoursInput}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/[^\d]/g, "");
                onTargetHoursChange(digitsOnly);
              }}
              placeholder="請輸入正整數，例：40"
              aria-invalid={Boolean(targetHoursError)}
              aria-describedby={
                targetHoursError ? "target-hours-error" : "target-hours-hint"
              }
              className={[
                "w-full pl-4 pr-14 py-2.5 rounded-full border text-sm tabular-nums text-white placeholder:text-white/45 outline-none",
                targetHoursError
                  ? "bg-white/14 border-white/80"
                  : "bg-white/[0.06] border-white/20 hover:border-white/40 focus:border-white/80 focus:bg-white/[0.09]",
              ].join(" ")}
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-medium text-white/55">
              小時
            </span>
          </div>

          {/* 常用時數快捷按鈕 */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-white/50 mr-1">常用</span>
            {PRESET_HOURS.map((h) => {
              const active = targetHoursInput === String(h);
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => onTargetHoursChange(String(h))}
                  className={[
                    "px-3 py-1 rounded-full text-xs font-medium tabular-nums cursor-pointer whitespace-nowrap border",
                    active
                      ? "bg-white text-black border-white font-semibold"
                      : "bg-white/[0.06] border-white/20 text-white/80 hover:bg-white/14 hover:border-white/45",
                  ].join(" ")}
                >
                  {h}h
                </button>
              );
            })}
          </div>

          {targetHoursError ? (
            <p
              id="target-hours-error"
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs font-medium text-white bg-white/12 border border-white/35 rounded-full px-3 py-1.5"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-white" />
              <span>{targetHoursError}</span>
            </p>
          ) : (
            <p
              id="target-hours-hint"
              className="mt-2 text-xs text-white/55 leading-relaxed"
            >
              累計剛好達到此目標時數時自動停止；最後一日不足完整班別會自動調整下班時間湊滿（僅限正整數小時）。
            </p>
          )}
        </div>

        {/* 學系（選填） */}
        <div>
          <label
            htmlFor="worker-department"
            className="flex items-center gap-1.5 text-sm font-medium text-white/90 mb-2"
          >
            <GraduationCap className="w-4 h-4 text-white/70" />
            <span>學系／系所班級</span>
            <span className="text-xs font-normal text-white/50">
              （選填，可留空）
            </span>
          </label>
          <input
            id="worker-department"
            type="text"
            value={department}
            onChange={(e) => onDepartmentChange(e.target.value)}
            placeholder="例：資訊科學系 二年級"
            className="w-full px-4 py-2.5 rounded-full border border-white/20 hover:border-white/40 focus:border-white/80 bg-white/[0.06] focus:bg-white/[0.09] text-sm text-white placeholder:text-white/45 outline-none"
          />
          <p className="mt-2 text-xs text-white/50">
            若留空，表單將維持原始「□系所班級：」空白格式；其餘表頭欄位皆保持範本原樣。
          </p>
        </div>
      </div>
    </section>
  );
}
