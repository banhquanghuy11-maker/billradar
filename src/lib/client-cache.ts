const MEMORY_CACHE = new Map<string, { data: unknown; ts: number }>();
const DEFAULT_TTL_MS = 5 * 60 * 1000;

/**
 * Bộ nhớ đệm nhẹ phía client (RAM + sessionStorage) giúp chuyển tab Trang chủ ↔ Ví
 * hiển thị ngay lập tức trong 0ms rồi làm mới dữ liệu ngầm ở nền.
 */
export function readClientCache<T>(
  key: string,
  maxAgeMs = DEFAULT_TTL_MS
): T | null {
  const now = Date.now();
  const inMem = MEMORY_CACHE.get(key);
  if (inMem && now - inMem.ts <= maxAgeMs) {
    return inMem.data as T;
  }

  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: T; ts: number };
    if (
      parsed &&
      typeof parsed.ts === "number" &&
      now - parsed.ts <= maxAgeMs
    ) {
      MEMORY_CACHE.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // Bỏ qua nếu sessionStorage bị hạn chế
  }
  return null;
}

export function writeClientCache<T>(key: string, data: T): void {
  const entry = { data, ts: Date.now() };
  MEMORY_CACHE.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Bỏ qua nếu đầy bộ nhớ session
  }
}

export function invalidateClientCache(prefix?: string): void {
  if (!prefix) {
    MEMORY_CACHE.clear();
  } else {
    for (const k of MEMORY_CACHE.keys()) {
      if (k.startsWith(prefix)) MEMORY_CACHE.delete(k);
    }
  }
  if (typeof window === "undefined") return;
  try {
    if (!prefix) return;
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(prefix)) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // Bỏ qua
  }
}
