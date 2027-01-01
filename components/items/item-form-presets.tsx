"use client";

import * as React from "react";
import { cn } from "cn";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { getServiceVisualByKey } from "@/src/lib/service-icons";

interface ItemFormPresetsProps {
  selectedPresetId: string | null;
  onSelect: (preset: StudentPreset) => void;
}

/**
 * Dải chip mẫu chọn nhanh 1 chạm cho hóa đơn định kỳ.
 * Mọi nút đều có `type="button"` để không kích hoạt submit nhầm trên Mobile.
 */
export function ItemFormPresets({
  selectedPresetId,
  onSelect,
}: ItemFormPresetsProps) {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-0.5 px-0.5">
      {STUDENT_PRESETS.map((preset) => {
        const active = selectedPresetId === preset.id;
        const visual = getServiceVisualByKey(preset.serviceKey);
        const PresetIcon = visual.icon;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset)}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-3 px-2.5 py-1 text-xs font-extrabold whitespace-nowrap transition-all active:border-b-0 active:translate-y-0.5 cursor-pointer",
              active
                ? "border-emerald-500 border-b-emerald-600 bg-[#E8FBF3] text-emerald-800 ring-2 ring-emerald-400/35 dark:border-emerald-500 dark:bg-emerald-950/70 dark:text-emerald-200"
                : "border-border border-b-[#DCD3C4] bg-card text-foreground hover:bg-muted/50 dark:border-b-[#151A24]"
            )}
          >
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-lg",
                visual.bgClass
              )}
            >
              <PresetIcon className="size-3" />
            </span>
            <span>{preset.label}</span>
          </button>
        );
      })}
    </div>
  );
}
