"use client";

import * as React from "react";
import type { ProEntitlementFeature } from "@/src/lib/pro-entitlements";
import type { ProFeatureKey } from "@/src/lib/subscription";
import {
  ProUpsellSheet,
  type UnifiedProUpsellFeature,
} from "@/src/components/pro-upsell-sheet";

export interface ProContextValue {
  isPro: boolean;
  isAdmin: boolean;
  plan: "free" | "pro";
  proExpiresAt: string | null;
  openUpgradeModal: (highlightFeature?: ProFeatureKey | null) => void;
  openUpsell: (feature: ProEntitlementFeature) => void;
  refreshProStatus: () => Promise<{
    isPro: boolean;
    proExpiresAt: string | null;
  }>;
}

const DEFAULT_PRO_CONTEXT: ProContextValue = {
  isPro: false,
  isAdmin: false,
  plan: "free",
  proExpiresAt: null,
  openUpgradeModal: () => {},
  openUpsell: () => {},
  refreshProStatus: async () => ({ isPro: false, proExpiresAt: null }),
};

const ProContext = React.createContext<ProContextValue>(DEFAULT_PRO_CONTEXT);

interface ProProviderProps {
  initialIsPro: boolean;
  initialIsAdmin: boolean;
  initialPlan: "free" | "pro";
  initialProExpiresAt: string | null;
  children: React.ReactNode;
}

export function ProProvider({
  initialIsPro,
  initialIsAdmin,
  initialPlan,
  initialProExpiresAt,
  children,
}: ProProviderProps) {
  const [isPro, setIsPro] = React.useState(initialIsPro);
  const [isAdmin] = React.useState(initialIsAdmin);
  const [plan, setPlan] = React.useState<"free" | "pro">(initialPlan);
  const [proExpiresAt, setProExpiresAt] = React.useState<string | null>(
    initialProExpiresAt
  );
  const [upsellOpen, setUpsellOpen] = React.useState(false);
  const [upsellFeature, setUpsellFeature] =
    React.useState<UnifiedProUpsellFeature | null>(null);

  React.useEffect(() => {
    setIsPro(initialIsPro);
    setPlan(initialPlan);
    setProExpiresAt(initialProExpiresAt);
  }, [initialIsPro, initialPlan, initialProExpiresAt]);

  const openUpgradeModal = React.useCallback(
    (feature: ProFeatureKey | null = null) => {
      setUpsellFeature(feature);
      setUpsellOpen(true);
    },
    []
  );

  const openUpsell = React.useCallback((feature: ProEntitlementFeature) => {
    setUpsellFeature(feature);
    setUpsellOpen(true);
  }, []);

  const refreshProStatus = React.useCallback(async () => {
    try {
      const res = await fetch("/api/pro/status", { cache: "no-store" });
      if (!res.ok) {
        return { isPro, proExpiresAt };
      }
      const data = await res.json();
      const nextIsPro = Boolean(data.isPro);
      const nextPlan: "free" | "pro" = nextIsPro ? "pro" : "free";
      const nextExpires = (data.proExpiresAt ?? null) as string | null;

      setIsPro(nextIsPro);
      setPlan(nextPlan);
      setProExpiresAt(nextExpires);

      if (nextIsPro) {
        window.dispatchEvent(new CustomEvent("tingvi:data-updated"));
      }
      return { isPro: nextIsPro, proExpiresAt: nextExpires };
    } catch {
      return { isPro, proExpiresAt };
    }
  }, [isPro, proExpiresAt]);

  // Hỗ trợ mở hộp thoại nâng cấp Pro duy nhất qua CustomEvent
  React.useEffect(() => {
    const handleOpen = (event: Event) => {
      const custom = event as CustomEvent<{
        feature?: UnifiedProUpsellFeature | null;
      }>;
      setUpsellFeature(custom.detail?.feature ?? null);
      setUpsellOpen(true);
    };
    window.addEventListener("tingvi:open-pro-upgrade", handleOpen);
    return () =>
      window.removeEventListener("tingvi:open-pro-upgrade", handleOpen);
  }, []);

  const value = React.useMemo<ProContextValue>(
    () => ({
      isPro,
      isAdmin,
      plan,
      proExpiresAt,
      openUpgradeModal,
      openUpsell,
      refreshProStatus,
    }),
    [
      isPro,
      isAdmin,
      plan,
      proExpiresAt,
      openUpgradeModal,
      openUpsell,
      refreshProStatus,
    ]
  );

  return (
    <ProContext.Provider value={value}>
      {children}
      <ProUpsellSheet
        open={upsellOpen}
        feature={upsellFeature}
        onOpenChange={setUpsellOpen}
      />
    </ProContext.Provider>
  );
}

export function usePro(): ProContextValue {
  return React.useContext(ProContext);
}
