import { cn } from "cn";

interface TingCoinIconProps {
  size?: number;
  className?: string;
}

export function TingCoinIcon({ size = 20, className }: TingCoinIconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0", className)}
    >
      <circle cx="16" cy="16" r="14.5" fill="#D99516" />
      <circle cx="16" cy="15" r="13" fill="#F6C84B" />
      <circle cx="16" cy="15" r="10.5" fill="#FFE89A" />
      <circle
        cx="16"
        cy="15"
        r="8.5"
        stroke="#E3A927"
        strokeWidth="1.25"
      />
      <path
        d="M11 10.5h10v2.7h-3.55v7.3h-2.9v-7.3H11v-2.7Z"
        fill="#A96510"
      />
      <path
        d="m23.7 5.2.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
        fill="white"
        fillOpacity=".9"
      />
      <path
        d="M8 6.5a11 11 0 0 1 4.2-2.4"
        stroke="white"
        strokeOpacity=".8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface TingPointBadgeProps {
  points: number;
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function TingPointBadge({
  points,
  label,
  size = "md",
  className,
}: TingPointBadgeProps) {
  const safePoints = Math.max(0, Math.trunc(Number(points) || 0));
  const dimensions =
    size === "lg"
      ? "gap-1.5 px-3 py-1 text-base"
      : size === "sm"
        ? "gap-1 px-2 py-0.5 text-[11px]"
        : "gap-1 px-2.5 py-1 text-xs";
  const iconSize = size === "lg" ? 24 : size === "sm" ? 16 : 20;

  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full border border-amber-300/90 bg-gradient-to-r from-amber-50 to-yellow-100 font-black leading-none tabular-nums text-amber-950 shadow-[0_1px_2px_rgba(180,120,20,.12)] dark:border-amber-700/80 dark:from-amber-950/85 dark:to-yellow-950/75 dark:text-amber-100",
        dimensions,
        className
      )}
    >
      <TingCoinIcon size={iconSize} />
      <span>{safePoints}</span>
      {label && <span className="font-bold opacity-80">{label}</span>}
    </span>
  );
}
