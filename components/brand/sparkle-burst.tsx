"use client";

import * as React from "react";

interface BurstParticle {
  id: number;
  dx: string;
  dy: string;
  rot: string;
  color: string;
  size: number;
  shape: "dot" | "pill" | "star";
  delay: string;
}

const PASTEL_COLORS = [
  "#10B981", // xanh ngọc
  "#FB7185", // hồng dâu
  "#FBBF24", // vàng bơ
  "#A78BFA", // tím oải hương
  "#38BDF8", // xanh trời
  "#F472B6", // hồng kẹo
];

function createParticles(seed: number): BurstParticle[] {
  const count = 16;
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + ((seed % 7) * 0.08);
    const radius = 58 + ((i * 19 + seed * 7) % 52);
    const dx = Math.round(Math.cos(angle) * radius);
    const dy = Math.round(Math.sin(angle) * radius - 14);
    const rot = `${((i % 2 === 0 ? 1 : -1) * (90 + (i * 23) % 160))}deg`;
    const shapes: Array<BurstParticle["shape"]> = ["star", "dot", "pill"];
    return {
      id: i,
      dx: `${dx}px`,
      dy: `${dy}px`,
      rot,
      color: PASTEL_COLORS[i % PASTEL_COLORS.length],
      size: i % 3 === 0 ? 12 : 8,
      shape: shapes[i % shapes.length],
      delay: `${(i % 4) * 28}ms`,
    };
  });
}

/**
 * Kích hoạt hiệu ứng lấp lánh / hạt confetti pastel nhẹ (0.8s) toàn app
 * khi người dùng bấm "Đã đóng" hoặc "Lưu" thành công.
 */
export function triggerSparkleBurst() {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  window.dispatchEvent(new CustomEvent("tingvi:sparkle"));
}

export function SparkleBurstOverlay() {
  const [burstId, setBurstId] = React.useState<number | null>(null);
  const timerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    const onBurst = () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      setBurstId(Date.now());
      timerRef.current = window.setTimeout(() => {
        setBurstId(null);
        timerRef.current = null;
      }, 840);
    };

    window.addEventListener("tingvi:sparkle", onBurst);
    return () => {
      window.removeEventListener("tingvi:sparkle", onBurst);
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const particles = React.useMemo(
    () => (burstId ? createParticles(burstId) : []),
    [burstId]
  );

  if (!burstId) return null;

  return (
    <div
      key={burstId}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
    >
      <div className="fixed left-1/2 top-[38%]">
        {particles.map((p) => (
          <span
            key={p.id}
            style={
              {
                "--dx": p.dx,
                "--dy": p.dy,
                "--rot": p.rot,
                animation: `tingvi-confetti-pop 780ms cubic-bezier(0.16, 1, 0.3, 1) ${p.delay} forwards`,
              } as React.CSSProperties
            }
            className="absolute left-0 top-0 block will-change-transform"
          >
            {p.shape === "star" ? (
              <svg
                width={p.size}
                height={p.size}
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M8 0.5L9.8 6.2L15.5 8L9.8 9.8L8 15.5L6.2 9.8L0.5 8L6.2 6.2L8 0.5Z"
                  fill={p.color}
                />
              </svg>
            ) : p.shape === "pill" ? (
              <span
                style={{
                  width: p.size + 2,
                  height: Math.max(5, Math.round(p.size * 0.55)),
                  backgroundColor: p.color,
                }}
                className="block rounded-full"
              />
            ) : (
              <span
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                }}
                className="block rounded-full"
              />
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
