"use client";

import * as React from "react";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: { transcript?: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Gộp các mảnh kết quả Web Speech API mà không bị nhân đôi chữ (lỗi phổ biến trên Chrome Android
 * khi engine trả về các kết quả lặp lại hoặc cộng dồn tiền tố).
 */
export function mergeSpeechTranscriptParts(parts: string[]): string {
  let acc = "";

  for (const rawPart of parts) {
    const next = rawPart.replace(/\s+/g, " ").trim();
    if (!next) continue;

    if (!acc) {
      acc = next;
      continue;
    }

    const accLow = acc.toLowerCase();
    const nextLow = next.toLowerCase();

    if (nextLow === accLow) {
      continue;
    }

    // Chrome Android hay gửi lại cả câu dài hơn bắt đầu bằng đoạn trước đó:
    // VD: ["cơm", "cơm 35k"] -> giữ "cơm 35k"
    if (
      nextLow.startsWith(accLow) &&
      (nextLow.length === accLow.length || nextLow[accLow.length] === " ")
    ) {
      acc = next;
      continue;
    }

    // Tránh lặp lại cụm từ đã nằm ở cuối câu
    if (
      accLow.endsWith(nextLow) &&
      (accLow.length === nextLow.length ||
        accLow[accLow.length - nextLow.length - 1] === " ")
    ) {
      continue;
    }

    // Gộp khít phần từ bị chồng lấn giữa cuối acc và đầu next
    const accWords = acc.split(" ");
    const nextWords = next.split(" ");
    const maxOverlap = Math.min(accWords.length, nextWords.length);
    let overlap = 0;

    for (let k = maxOverlap; k >= 1; k -= 1) {
      let matched = true;
      for (let idx = 0; idx < k; idx += 1) {
        if (
          accWords[accWords.length - k + idx].toLowerCase() !==
          nextWords[idx].toLowerCase()
        ) {
          matched = false;
          break;
        }
      }
      if (matched) {
        overlap = k;
        break;
      }
    }

    if (overlap > 0) {
      const remaining = nextWords.slice(overlap);
      if (remaining.length > 0) {
        acc = `${acc} ${remaining.join(" ")}`;
      }
    } else {
      acc = `${acc} ${next}`;
    }
  }

  return acc.trim();
}

interface UseVoiceInputOptions {
  onTranscript?: (text: string, isFinal: boolean) => void;
}

export const VOICE_UNSUPPORTED_MESSAGE =
  "Trình duyệt này chưa hỗ trợ đọc Mic — bạn gõ nhanh 1 dòng cũng tách tự động nhé.";

export const VOICE_PERMISSION_DENIED_MESSAGE =
  "Trình duyệt chưa cấp quyền Mic — bạn gõ nhanh 1 dòng cũng tách tự động nhé.";

/**
 * Hook ghi giọng nói tiếng Việt 1 chạm (Web Speech API, chuẩn cho Mobile Android & iOS):
 * - `lang = "vi-VN"`, `continuous = false`, `interimResults = true`
 * - Tách riêng `interimTranscript` (chỉ để hiển thị đang nghe) và kết quả cuối `isFinal === true`
 * - Chống cộng dồn lặp chữ khi Chrome Android trả về nhiều result chồng lấn.
 */
export function useVoiceInput(options: UseVoiceInputOptions = {}) {
  const [supported, setSupported] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState("");
  const [interimTranscript, setInterimTranscript] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const sessionIdRef = React.useRef(0);
  const hasCommittedFinalRef = React.useRef(false);
  const latestInterimRef = React.useRef("");
  const onTranscriptRef = React.useRef(options.onTranscript);
  onTranscriptRef.current = options.onTranscript;

  React.useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      sessionIdRef.current += 1;
      try {
        recognitionRef.current?.abort();
      } catch {
        // Bỏ qua
      }
      recognitionRef.current = null;
    };
  }, []);

  const clearError = React.useCallback(() => {
    setError(null);
  }, []);

  const stopListening = React.useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Bỏ qua
    }
    setListening(false);
    setInterimTranscript("");
  }, []);

  const startListening = React.useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(VOICE_UNSUPPORTED_MESSAGE);
      return;
    }

    setError(null);
    setTranscript("");
    setInterimTranscript("");
    hasCommittedFinalRef.current = false;
    latestInterimRef.current = "";

    sessionIdRef.current += 1;
    const currentSessionId = sessionIdRef.current;

    try {
      recognitionRef.current?.abort();
    } catch {
      // Bỏ qua
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "vi-VN";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (sessionIdRef.current !== currentSessionId) return;
        setListening(true);
      };

      recognition.onresult = (event) => {
        if (sessionIdRef.current !== currentSessionId) return;

        const finalParts: string[] = [];
        const interimParts: string[] = [];

        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const part = res?.[0]?.transcript?.trim() ?? "";
          if (!part) continue;
          if (res?.isFinal) {
            finalParts.push(part);
          } else {
            interimParts.push(part);
          }
        }

        const finalText = mergeSpeechTranscriptParts(finalParts);
        const interimText = mergeSpeechTranscriptParts(interimParts);

        if (finalText) {
          // Chỉ lấy đúng kết quả cuối của lượt nói này, tuyệt đối không cộng dồn final cũ
          hasCommittedFinalRef.current = true;
          latestInterimRef.current = "";
          setInterimTranscript("");
          setTranscript(finalText);
          onTranscriptRef.current?.(finalText, true);
        } else if (interimText) {
          // Chỉ dùng để hiển thị chữ đang nghe theo thời gian thực
          latestInterimRef.current = interimText;
          setInterimTranscript(interimText);
          setTranscript(interimText);
          onTranscriptRef.current?.(interimText, false);
        }
      };

      recognition.onerror = (event) => {
        if (sessionIdRef.current !== currentSessionId) return;
        setListening(false);
        setInterimTranscript("");
        const code = event.error ?? "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError(VOICE_PERMISSION_DENIED_MESSAGE);
        } else if (code === "audio-capture") {
          setError(
            "Không tìm thấy Micro trên thiết bị — bạn gõ nhanh 1 dòng cũng tách tự động nhé."
          );
        } else if (code === "no-speech") {
          setError(
            "Chưa nghe rõ giọng nói — bạn chạm Mic nói lại (VD: Cơm 35k) nhé."
          );
        } else if (code === "network") {
          setError(
            "Cần có mạng để nhận diện giọng nói — bạn vẫn có thể gõ nhanh 1 dòng nhé."
          );
        } else if (code !== "aborted") {
          setError(
            "Chưa nhận diện được giọng nói — bạn thử nói lại hoặc gõ nhanh 1 dòng nhé."
          );
        }
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== currentSessionId) return;
        setListening(false);
        setInterimTranscript("");

        // Dự phòng cho Chrome Android: nếu mic kết thúc mà chưa bắn khung isFinal cuối cùng
        if (!hasCommittedFinalRef.current && latestInterimRef.current) {
          const fallbackFinal = latestInterimRef.current;
          hasCommittedFinalRef.current = true;
          latestInterimRef.current = "";
          setTranscript(fallbackFinal);
          onTranscriptRef.current?.(fallbackFinal, true);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setInterimTranscript("");
      setError(VOICE_PERMISSION_DENIED_MESSAGE);
    }
  }, []);

  const toggleListening = React.useCallback(() => {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  }, [listening, startListening, stopListening]);

  return {
    supported,
    listening,
    transcript,
    interimTranscript,
    error,
    clearError,
    startListening,
    stopListening,
    toggleListening,
  };
}
