"use client";

import * as React from "react";
import { AlertCircle, Loader2, Play, RotateCw, Sparkles } from "lucide-react";
import { cn } from "cn";
import { ChibiAvatar } from "@/components/avatar/chibi-avatar";
import { useMascot } from "@/components/mascot/mascot-context";
import { usePro } from "@/components/pro/pro-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TingCoinIcon, TingPointBadge } from "./ting-coin-badge";
import type { ChibiAvatarConfig, ChibiMood } from "@/src/lib/chibi-avatar-config";
import { normalizeChibiAvatarConfig } from "@/src/lib/chibi-avatar-config";

type GamePhase = "idle" | "playing" | "submitting" | "finished";
type FallingKind = "coin" | "gold" | "sale" | "drink" | "shipping";

interface FallingItem {
  id: number;
  x: number;
  y: number;
  kind: FallingKind;
}

interface FloatingEffect {
  id: number;
  text: string;
  x: number;
  y: number;
  positive: boolean;
}

interface GameStatus {
  canPlay: boolean;
  hasLoggedToday: boolean;
  alreadyPlayedToday: boolean;
  avatarConfig: ChibiAvatarConfig;
}

const GAME_SECONDS = 15;
const ITEM_DETAILS: Record<
  FallingKind,
  { emoji: string; label: string; points: number; color: string; trap: boolean }
> = {
  coin: {
    emoji: "🪙",
    label: "Xu Ting +10",
    points: 10,
    color: "#DCFCE7",
    trap: false,
  },
  gold: {
    emoji: "💎",
    label: "Xu Vàng +25",
    points: 25,
    color: "#FEF3C7",
    trap: false,
  },
  sale: {
    emoji: "🛍️",
    label: "Sale 50% -15",
    points: -15,
    color: "#FFE4E6",
    trap: true,
  },
  drink: {
    emoji: "🧋",
    label: "Trà sữa -15",
    points: -15,
    color: "#FFE4E6",
    trap: true,
  },
  shipping: {
    emoji: "🚚",
    label: "Phí ship -10",
    points: -10,
    color: "#FFE4E6",
    trap: true,
  },
};

function randomFallingKind(): FallingKind {
  const pick = Math.random();
  if (pick < 0.1) return "gold";
  if (pick < 0.57) return "coin";
  if (pick < 0.72) return "sale";
  if (pick < 0.86) return "drink";
  return "shipping";
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(
    x + width,
    y + height,
    x + width - radius,
    y + height
  );
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

export function ChibiCatchGame() {
  const { avatarConfig, tingCoins, syncRewardBalances, setRewardShopOpen } =
    useMascot();
  const { isPro } = usePro();
  const stageRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const playerRef = React.useRef<HTMLDivElement>(null);
  const animationRef = React.useRef<number | null>(null);
  const playerXRef = React.useRef(0);
  const directionRef = React.useRef(0);
  const pendingPracticeRef = React.useRef<boolean | null>(null);
  const scoreRef = React.useRef(0);
  const caughtRef = React.useRef(0);
  const dodgedRef = React.useRef(0);
  const itemsRef = React.useRef<FallingItem[]>([]);
  const itemIdRef = React.useRef(0);

  const [status, setStatus] = React.useState<GameStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [phase, setPhase] = React.useState<GamePhase>("idle");
  const [practice, setPractice] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [caughtCoins, setCaughtCoins] = React.useState(0);
  const [dodgedTraps, setDodgedTraps] = React.useState(0);
  const [secondsLeft, setSecondsLeft] = React.useState(GAME_SECONDS);
  const [reward, setReward] = React.useState<number | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [mood, setMood] = React.useState<ChibiMood>("happy");
  const [shaking, setShaking] = React.useState(false);
  const [effects, setEffects] = React.useState<FloatingEffect[]>([]);
  const [progress, setProgress] = React.useState(100);

  const loadStatus = React.useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/rewards/minigame", {
        cache: "no-store",
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        setLoadError(json.error || "Chưa tải được trạng thái trò chơi.");
        return;
      }
      setStatus({
        canPlay: Boolean(json.canPlay),
        hasLoggedToday: Boolean(json.hasLoggedToday),
        alreadyPlayedToday: Boolean(json.alreadyPlayedToday),
        avatarConfig: normalizeChibiAvatarConfig(
          json.avatarConfig ?? avatarConfig
        ),
      });
    } catch {
      setLoadError("Lỗi kết nối máy chủ. Bạn thử lại nhé.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [avatarConfig]);

  React.useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  React.useEffect(
    () => () => {
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
      }
    },
    []
  );

  React.useEffect(() => {
    if (phase !== "playing") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        directionRef.current = event.key === "ArrowLeft" ? -1 : 1;
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (
        (event.key === "ArrowLeft" && directionRef.current < 0) ||
        (event.key === "ArrowRight" && directionRef.current > 0)
      ) {
        directionRef.current = 0;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      directionRef.current = 0;
    };
  }, [phase]);

  const addEffect = React.useCallback(
    (item: FallingItem, text: string, positive: boolean) => {
    const effect = { id: item.id, text, x: item.x, y: item.y, positive };
    setEffects((current) => [...current.slice(-3), effect]);
    window.setTimeout(() => {
      setEffects((current) => current.filter((entry) => entry.id !== effect.id));
    }, 750);
    },
    []
  );

  const finishGame = React.useCallback(async (isPractice: boolean) => {
    setPhase(isPractice ? "finished" : "submitting");
    if (isPractice) {
      setReward(0);
      return;
    }
    setSubmitError(null);
    try {
      const response = await fetch("/api/rewards/minigame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score: Math.max(0, scoreRef.current),
          caughtCoins: caughtRef.current,
          dodgedTraps: dodgedRef.current,
        }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json.ok) {
        setSubmitError(json.error || "Chưa nhận được Điểm Ting. Bạn thử tải lại nhé.");
        setPhase("finished");
        await loadStatus(true);
        return;
      }
      const granted = Number(json.reward);
      const nextCoins = Number(json.ting_coins);
      syncRewardBalances({ tingCoins: nextCoins });
      window.dispatchEvent(
        new CustomEvent("tingvi:coin-reward", {
          detail: {
            granted,
            ting_coins: nextCoins,
            is_pro: Boolean(json.is_pro),
            label: `🪙 +${granted} Điểm Ting từ Chibi Hứng Xu`,
          },
        })
      );
      setReward(granted);
      setPhase("finished");
      await loadStatus(true);
    } catch {
      setSubmitError("Lỗi kết nối khi nhận thưởng. Hãy tải lại trạng thái nhé.");
      setPhase("finished");
      await loadStatus(true);
    }
  }, [loadStatus, syncRewardBalances]);

  function startGame(isPractice: boolean) {
    if (phase === "playing" || phase === "submitting") {
      return;
    }

    setPractice(isPractice);
    setScore(0);
    setCaughtCoins(0);
    setDodgedTraps(0);
    setSecondsLeft(GAME_SECONDS);
    setReward(null);
    setSubmitError(null);
    setEffects([]);
    setMood("happy");
    setProgress(100);
    scoreRef.current = 0;
    caughtRef.current = 0;
    dodgedRef.current = 0;
    itemsRef.current = [];
    playerXRef.current = 0;
    directionRef.current = 0;
    pendingPracticeRef.current = isPractice;
    setPhase("playing");
  }

  React.useEffect(() => {
    if (phase !== "playing" || pendingPracticeRef.current === null) return;
    const isPractice = pendingPracticeRef.current;
    pendingPracticeRef.current = null;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!stage || !canvas || !context) {
      setLoadError(
        "Thiết bị chưa hỗ trợ khung trò chơi. Bạn thử trình duyệt khác nhé."
      );
      setPhase("idle");
      return;
    }

    playerXRef.current = stage.clientWidth / 2;
    let startTime: number | null = null;
    let lastSpawn = 0;
    let lastHudUpdate = 0;
    let lastFrameTime: number | null = null;

    const frame = (timestamp: number) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;
      const remaining = Math.max(0, GAME_SECONDS - elapsed);
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      const deltaSeconds = lastFrameTime === null
        ? 0
        : Math.min(0.05, (timestamp - lastFrameTime) / 1000);
      lastFrameTime = timestamp;
      const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
      if (
        canvas.width !== Math.round(width * pixelRatio) ||
        canvas.height !== Math.round(height * pixelRatio)
      ) {
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);

      playerXRef.current = Math.max(
        36,
        Math.min(width - 36, playerXRef.current + directionRef.current * 300 * deltaSeconds)
      );
      if (playerRef.current) {
        playerRef.current.style.left = `${playerXRef.current}px`;
      }

      if (timestamp - lastSpawn >= 430) {
        itemsRef.current.push({
          id: ++itemIdRef.current,
          x: 52 + Math.random() * Math.max(0, width - 104),
          y: 42,
          kind: randomFallingKind(),
        });
        lastSpawn = timestamp;
      }

      const speed = elapsed >= 10 ? 1.55 : 1;
      const retained: FallingItem[] = [];
      for (const item of itemsRef.current) {
        item.y += (150 + (item.kind === "gold" ? 5 : 0)) * speed * deltaSeconds;
        const detail = ITEM_DETAILS[item.kind];
        const nearPlayer =
          item.y >= height - 90 &&
          item.y <= height - 32 &&
          Math.abs(item.x - playerXRef.current) < 52;

        if (nearPlayer) {
          if (detail.trap) {
            scoreRef.current = Math.max(0, scoreRef.current + detail.points);
            setScore(scoreRef.current);
            addEffect(item, `${detail.points} · Cháy túi!`, false);
            setMood("worried");
            setShaking(true);
            window.setTimeout(() => setMood("happy"), 500);
            window.setTimeout(() => setShaking(false), 300);
          } else {
            scoreRef.current += detail.points;
            caughtRef.current += 1;
            setScore(scoreRef.current);
            setCaughtCoins(caughtRef.current);
            addEffect(item, `+${detail.points}`, true);
          }
          continue;
        }
        if (item.y > height + 10) {
          if (detail.trap) {
            dodgedRef.current += 1;
            setDodgedTraps(dodgedRef.current);
          }
          continue;
        }
        retained.push(item);

        const cardWidth = 106;
        const cardHeight = 42;
        drawRoundedRect(
          context,
          item.x - cardWidth / 2,
          item.y - cardHeight / 2,
          cardWidth,
          cardHeight,
          13
        );
        context.fillStyle = detail.color;
        context.fill();
        context.lineWidth = 1.5;
        context.strokeStyle = detail.trap ? "#FB7185" : "#FFFFFF";
        context.stroke();
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.font = "16px system-ui, sans-serif";
        context.fillText(detail.emoji, item.x, item.y - 7);
        context.fillStyle = detail.trap ? "#9F1239" : "#14532D";
        context.font = "bold 10px system-ui, sans-serif";
        context.fillText(detail.label, item.x, item.y + 12);
      }
      itemsRef.current = retained;

      if (timestamp - lastHudUpdate >= 80) {
        lastHudUpdate = timestamp;
        setSecondsLeft(Math.ceil(remaining * 10) / 10);
        setProgress((remaining / GAME_SECONDS) * 100);
      }

      if (remaining <= 0) {
        animationRef.current = null;
        void finishGame(isPractice);
        return;
      }
      animationRef.current = window.requestAnimationFrame(frame);
    };
    animationRef.current = window.requestAnimationFrame(frame);
    return () => {
      if (animationRef.current !== null) {
        window.cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [addEffect, finishGame, phase]);

  function movePlayer(event: React.PointerEvent<HTMLDivElement>) {
    if (
      phase !== "playing" ||
      !stageRef.current ||
      (event.type === "pointermove" &&
        event.pointerType !== "touch" &&
        event.buttons === 0)
    ) {
      return;
    }
    const bounds = stageRef.current.getBoundingClientRect();
    playerXRef.current = Math.max(
      36,
      Math.min(bounds.width - 36, event.clientX - bounds.left)
    );
    directionRef.current = 0;
  }

  function openQuickAdd() {
    setRewardShopOpen(false);
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("tingvi:open-quick-add"));
    }, 0);
  }

  const visibleAvatar = status?.avatarConfig ?? avatarConfig;
  const gameActive = phase === "playing" || phase === "submitting";

  return (
    <div className="space-y-3">
      {loadError && (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs font-bold">
            {loadError}
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex min-h-44 items-center justify-center gap-2 text-sm font-bold text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Đang chuẩn bị sân chơi...
        </div>
      ) : !gameActive && phase !== "finished" ? (
        <div className="space-y-3 rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-card to-amber-50 p-4 text-center dark:border-emerald-900/70 dark:from-emerald-950/45 dark:via-card dark:to-amber-950/25">
          <div className="mx-auto size-28">
            <ChibiAvatar
              config={visibleAvatar}
              isPro={isPro}
              mood="happy"
              className="drop-shadow-sm"
            />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-foreground">
              Chibi Hứng Xu — Né Cám Dỗ
            </h3>
            <p className="text-xs font-semibold text-muted-foreground">
              Hứng xu xanh · Né Sale 50%, trà sữa, phí ship · Chơi trong 15 giây
            </p>
          </div>
          {status?.alreadyPlayedToday && (
            <p className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200">
              ✅ Hôm nay bạn đã nhận thưởng rồi · Hẹn ngày mai nhé!
            </p>
          )}
          {!status?.hasLoggedToday && (
            <p className="text-xs font-bold leading-relaxed text-foreground">
              Ghi 1 khoản chi tiêu hôm nay để mở khóa vé chơi Hứng Xu (15 giây) nhé!
            </p>
          )}
          {status?.canPlay ? (
            <Button
              type="button"
              size="lg"
              onClick={() => startGame(false)}
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 font-black text-white shadow-md hover:from-emerald-600 hover:to-teal-600"
            >
              <Play className="size-4 fill-current" />
              Bắt đầu 15 giây
            </Button>
          ) : !status?.hasLoggedToday ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button type="button" onClick={openQuickAdd} className="rounded-2xl font-black">
                ✍️ Ghi ngay
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => startGame(true)}
                className="rounded-2xl font-black"
              >
                Chơi thử cho vui (0 điểm)
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={() => startGame(true)}
              className="w-full rounded-2xl font-black"
            >
              Chơi giải trí
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div
            ref={stageRef}
            className={cn(
              "relative h-[400px] touch-none select-none overflow-hidden rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-sky-100 via-[#E6F8FF] to-emerald-100 shadow-inner dark:border-sky-900 dark:from-slate-900 dark:via-slate-800 dark:to-emerald-950",
              shaking && "animate-[tingvi-game-shake_.28s_ease-in-out]"
            )}
            onPointerDown={(event) => {
              if (phase !== "playing") return;
              event.currentTarget.setPointerCapture(event.pointerId);
              movePlayer(event);
            }}
            onPointerMove={movePlayer}
            aria-label="Sân chơi Chibi Hứng Xu"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 bg-gradient-to-b from-white/75 to-transparent px-3 pb-5 pt-3 dark:from-slate-950/70">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full border border-white/80 bg-white/80 px-2.5 py-1 text-sm font-black tabular-nums text-slate-900 shadow-sm dark:border-white/10 dark:bg-slate-950/70 dark:text-white">
                  {secondsLeft.toFixed(1)}s
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/95 px-2.5 py-1 text-sm font-black tabular-nums text-amber-950 dark:border-amber-700 dark:bg-amber-950/80 dark:text-amber-100">
                  <TingCoinIcon size={18} />
                  {score}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/70 dark:bg-black/30">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-[width] duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-emerald-200/80 to-transparent dark:from-emerald-950/80" />
            <canvas
              ref={canvasRef}
              className="pointer-events-none absolute inset-0 size-full"
              aria-hidden="true"
            />
            <div
              ref={playerRef}
              className="pointer-events-none absolute bottom-2 z-10 size-[68px] -translate-x-1/2"
              style={{ left: "50%" }}
            >
              <ChibiAvatar
                config={visibleAvatar}
                isPro={isPro}
                mood={mood}
                className="drop-shadow-md"
              />
            </div>
            {effects.map((effect) => (
              <span
                key={effect.id}
                className={cn(
                  "pointer-events-none absolute z-20 animate-[tingvi-game-float_.75s_ease-out_forwards] text-sm font-black drop-shadow-sm",
                  effect.positive
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-rose-700 dark:text-rose-300"
                )}
                style={{ left: effect.x, top: effect.y }}
              >
                {effect.text}
              </span>
            ))}
            {phase === "submitting" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-white/75 text-sm font-black text-foreground backdrop-blur-sm dark:bg-slate-950/75">
                <Loader2 className="size-6 animate-spin text-emerald-500" />
                Đang cộng Điểm Ting...
              </div>
            )}
            {phase === "finished" && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-white/85 p-5 text-center backdrop-blur-sm dark:bg-slate-950/85">
                {submitError ? (
                  <>
                    <AlertCircle className="size-8 text-rose-500" />
                    <p className="text-sm font-black text-foreground">
                      {submitError}
                    </p>
                    <Button type="button" variant="outline" onClick={() => void loadStatus()}>
                      Tải lại trạng thái
                    </Button>
                  </>
                ) : (
                  <>
                    <Sparkles className="size-8 text-amber-500" />
                    <p className="text-sm font-black text-foreground">
                      {practice
                        ? "Chơi vui là chính, mai quay lại nhận xu nhé!"
                        : "Xuất sắc! Né gọn cám dỗ — nhận ngay"}
                    </p>
                    {reward !== null && reward > 0 && (
                      <TingPointBadge
                        points={reward}
                        label="Điểm Ting"
                        size="lg"
                      />
                    )}
                    <p className="text-xs font-bold text-muted-foreground">
                      Điểm game: {score} · Hứng {caughtCoins} xu · Né {dodgedTraps} bẫy
                    </p>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPhase("idle");
                    setReward(null);
                    setSubmitError(null);
                  }}
                  className="rounded-2xl font-black"
                >
                  <RotateCw className="size-4" />
                  Chơi tiếp
                </Button>
              </div>
            )}
          </div>

          {phase === "playing" && (
            <p className="text-center text-[11px] font-bold text-muted-foreground">
              Chạm &amp; kéo Chibi · Máy tính dùng phím ← →
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 dark:border-amber-900/60 dark:bg-amber-950/30">
        <span className="text-[11px] font-bold text-muted-foreground">
          Điểm Ting đang có
        </span>
        <TingPointBadge points={tingCoins} size="sm" />
      </div>
    </div>
  );
}
