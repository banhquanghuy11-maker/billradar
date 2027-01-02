"use client";

import * as React from "react";
import { cn } from "cn";
import { getPersonaConfig } from "@/src/lib/persona-config";
import { STUDENT_PRESETS, type StudentPreset } from "@/src/lib/presets";
import { getServiceVisualByKey } from "@/src/lib/service-icons";
import { useUserPrefs } from "@/components/layout/user-prefs-context";

interface ItemFormPresetsProps {
  selectedPresetId: string | null;
  onSelect: (preset: StudentPreset) => void;
}

/**
 * Dải chip mẫu chọn nhanh 1 chạm cho hóa đơn định kỳ,
 * tự xếp các mẫu ưu tiên theo `user_persona` lên đầu.
 */
export function ItemFormPresets({
  selectedPresetId,
  onSelect,
}: ItemFormPresetsProps) {
  const { userPersona } = useUserPrefs();

  const orderedPresets = React.useMemo(() => {
    const priority = getPersonaConfig(userPersona).priorityBillPresetIds;
    const rank = new Map(priority.map((id, idx) => [id, idx]));
    return [...STUDENT_PRESETS].sort((a, b) => {
      const ra = rank.has(a.id) ? (rank.get(a.id) as number) : 99;
      const rb = rank.has(b.id) ? (rank.get(b.id) as number) : 99;
      return ra - rb;
    });
  }, [userPersona]);

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-0.5 px-0.5">
      {orderedPresets.map((preset) => {
        const active = selectedPresetId === preset.id;
        const visual = getServiceVisualByKey(preset.serviceKey);
        const PresetIcon = visual.icon;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelect(preset)}
            className={cn(
              "inline-flex min-h-8.5 shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all active:scale-95 cursor-pointer",
              active
                ? "border-emerald-600 bg-emerald-50 text-emerald-800 font-semibold dark:border-emerald-500 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800"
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
