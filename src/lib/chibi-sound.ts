const SOUND_STORAGE_KEY = "tingvi_sound_enabled";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isSoundEnabledLocal(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const val = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (val === "0" || val === "false") return false;
    return true;
  } catch {
    return true;
  }
}

export function setSoundEnabledLocal(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  type: OscillatorType = "sine"
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Tiếng đồng xu "ting-teng" trong trẻo khi đút heo hoặc nhận Xu TingVí.
 */
export function playCoinTing(force = false): void {
  if (!force && !isSoundEnabledLocal()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    // B5 (987.77 Hz) -> E6 (1318.51 Hz) với hòa âm nhẹ tạo cảm giác xu kim loại trong trẻo
    playTone(ctx, 987.77, 0, 0.15, 0.16, "sine");
    playTone(ctx, 1975.53, 0, 0.09, 0.05, "triangle");
    playTone(ctx, 1318.51, 0.085, 0.28, 0.18, "sine");
    playTone(ctx, 2637.02, 0.085, 0.16, 0.05, "triangle");
  } catch {
    // Không làm gián đoạn trải nghiệm nếu thiết bị chặn audio
  }
}

/**
 * Nhạc hiệu vui vẻ 4 nốt dùng cho các khoảnh khắc hoàn thành.
 */
export function playPiggyComplete(force = false): void {
  if (!force && !isSoundEnabledLocal()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 523.25, 0, 0.14, 0.14, "triangle"); // C5
    playTone(ctx, 659.25, 0.09, 0.14, 0.15, "triangle"); // E5
    playTone(ctx, 783.99, 0.18, 0.16, 0.16, "triangle"); // G5
    playTone(ctx, 1046.5, 0.28, 0.38, 0.19, "sine"); // C6
  } catch {
    // Bỏ qua
  }
}

/**
 * Âm thanh leng keng mềm khi mua hoặc mặc thử phụ kiện cho Bé Ví.
 */
export function playShopChime(force = false): void {
  if (!force && !isSoundEnabledLocal()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    playTone(ctx, 783.99, 0, 0.12, 0.13, "sine"); // G5
    playTone(ctx, 1174.66, 0.07, 0.22, 0.15, "sine"); // D6
  } catch {
    // Bỏ qua
  }
}
