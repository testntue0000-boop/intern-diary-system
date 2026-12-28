"use client";

import { Check } from "lucide-react";

export type WizardStep = 1 | 2 | 3;

interface StepIndicatorProps {
  currentStep: WizardStep;
  step1Valid: boolean;
  onSelectStep: (step: WizardStep) => void;
}

const STEPS: { id: WizardStep; label: string; shortDesc: string }[] = [
  { id: 1, label: "基本資料", shortDesc: "姓名、時數與學系" },
  { id: 2, label: "日期與紅字", shortDesc: "年月與首日" },
  { id: 3, label: "每週課表", shortDesc: "勾選有課時段" },
];

export function StepIndicator({
  currentStep,
  step1Valid,
  onSelectStep,
}: StepIndicatorProps) {
  return (
    <nav aria-label="填寫步驟" className="w-full">
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((step) => {
          const isCurrent = currentStep === step.id;
          const isCompleted =
            step.id < currentStep ||
            (step.id === 1 && step1Valid && currentStep > 1);
          const isLocked = step.id > 1 && !step1Valid;

          return (
            <li key={step.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectStep(step.id)}
                aria-current={isCurrent ? "step" : undefined}
                className={[
                  "liquid-glass w-full flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-full text-left cursor-pointer",
                  isCurrent
                    ? "!bg-white/14 text-white"
                    : isCompleted
                      ? "text-white/90 hover:!bg-white/10"
                      : "text-white/60 hover:text-white/90 hover:!bg-white/8",
                  isLocked ? "opacity-70" : "",
                ].join(" ")}
              >
                <span
                  className={[
                    "shrink-0 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-semibold tabular-nums",
                    isCurrent
                      ? "bg-white text-black"
                      : isCompleted
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-white/60",
                  ].join(" ")}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" strokeWidth={2.5} />
                  ) : (
                    step.id
                  )}
                </span>
                <span className="min-w-0 flex flex-col">
                  <span className="text-[11px] sm:text-xs font-semibold leading-tight whitespace-nowrap">
                    {step.label}
                  </span>
                  <span className="text-[10px] text-white/55 truncate leading-tight mt-0.5 hidden sm:block">
                    {step.shortDesc}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
