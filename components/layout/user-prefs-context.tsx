"use client";

import * as React from "react";
import {
  normalizeBudgetMode,
  normalizeCycleStartDay,
  normalizeCycleType,
  normalizeFinancialGoal,
  normalizeUserPersona,
} from "@/src/lib/persona-config";
import type {
  BudgetMode,
  CycleType,
  FinancialGoal,
  UserPersona,
} from "@/types/database";

export interface UserPrefsState {
  userPersona: UserPersona;
  financialGoal: FinancialGoal;
  budgetMode: BudgetMode;
  cycleType: CycleType;
  cycleStartDay: number;
  monthlyBudgetLimit: number;
}

interface UserPrefsContextValue extends UserPrefsState {
  updatePrefs: (patch: Partial<UserPrefsState>) => void;
}

const DEFAULT_PREFS: UserPrefsState = {
  userPersona: "student",
  financialGoal: "control_spending",
  budgetMode: "wallet_dynamic",
  cycleType: "monthly",
  cycleStartDay: 1,
  monthlyBudgetLimit: 5_000_000,
};

const UserPrefsContext = React.createContext<UserPrefsContextValue>({
  ...DEFAULT_PREFS,
  updatePrefs: () => {},
});

export function UserPrefsProvider({
  initialPrefs,
  children,
}: {
  initialPrefs?: Partial<UserPrefsState>;
  children: React.ReactNode;
}) {
  const [prefs, setPrefs] = React.useState<UserPrefsState>(() => ({
    userPersona: normalizeUserPersona(initialPrefs?.userPersona),
    financialGoal: normalizeFinancialGoal(initialPrefs?.financialGoal),
    budgetMode: normalizeBudgetMode(initialPrefs?.budgetMode),
    cycleType: normalizeCycleType(initialPrefs?.cycleType),
    cycleStartDay: normalizeCycleStartDay(initialPrefs?.cycleStartDay),
    monthlyBudgetLimit: Math.max(
      0,
      Math.round(Number(initialPrefs?.monthlyBudgetLimit ?? 5_000_000))
    ),
  }));

  const updatePrefs = React.useCallback((patch: Partial<UserPrefsState>) => {
    setPrefs((prev) => ({
      userPersona:
        patch.userPersona !== undefined
          ? normalizeUserPersona(patch.userPersona)
          : prev.userPersona,
      financialGoal:
        patch.financialGoal !== undefined
          ? normalizeFinancialGoal(patch.financialGoal)
          : prev.financialGoal,
      budgetMode:
        patch.budgetMode !== undefined
          ? normalizeBudgetMode(patch.budgetMode)
          : prev.budgetMode,
      cycleType:
        patch.cycleType !== undefined
          ? normalizeCycleType(patch.cycleType)
          : prev.cycleType,
      cycleStartDay:
        patch.cycleStartDay !== undefined
          ? normalizeCycleStartDay(patch.cycleStartDay)
          : prev.cycleStartDay,
      monthlyBudgetLimit:
        patch.monthlyBudgetLimit !== undefined
          ? Math.max(0, Math.round(Number(patch.monthlyBudgetLimit) || 0))
          : prev.monthlyBudgetLimit,
    }));
  }, []);

  React.useEffect(() => {
    const handleEvent = (event: Event) => {
      const custom = event as CustomEvent<Partial<UserPrefsState>>;
      if (custom.detail) {
        updatePrefs(custom.detail);
      }
    };
    window.addEventListener("tingvi:prefs-updated", handleEvent);
    return () =>
      window.removeEventListener("tingvi:prefs-updated", handleEvent);
  }, [updatePrefs]);

  const value = React.useMemo(
    () => ({ ...prefs, updatePrefs }),
    [prefs, updatePrefs]
  );

  return (
    <UserPrefsContext.Provider value={value}>
      {children}
    </UserPrefsContext.Provider>
  );
}

export function useUserPrefs() {
  return React.useContext(UserPrefsContext);
}
