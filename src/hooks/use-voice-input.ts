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

interface UseVoiceInputOptions {
  onTranscript?: (text: string, isFinal: boolean) => void;
}

/**
 * Hook ghi giọng nói tiếng Việt 1 chạm (trình duyệt có sẵn, không cần máy chủ ngoài).
 * Tự phát hiện trình duyệt hỗ trợ và xử lý lỗi an toàn tuyệt đối.
 */
export function useVoiceInput(options: UseVoiceInputOptions = {}) {
  const [supported, setSupported] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const [transcript, setTranscript] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = React.useRef(options.onTranscript);
  onTranscriptRef.current = options.onTranscript;

  React.useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Bỏ qua
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = React.useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Bỏ qua
    }
    setListening(false);
  }, []);

  const startListening = React.useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError("Trình duyệt này chưa hỗ trợ giọng nói.");
      return;
    }

    setError(null);
    setTranscript("");

    try {
      recognitionRef.current?.abort();
    } catch {
      // Bỏ qua
    }

    try {
      const recognition = new Ctor();
      recognition.lang = "vi-VN";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let fullText = "";
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const part = res?.[0]?.transcript ?? "";
          fullText += part;
          if (res?.isFinal) hasFinal = true;
        }
        const cleaned = fullText.trim();
        setTranscript(cleaned);
        if (cleaned) {
          onTranscriptRef.current?.(cleaned, hasFinal);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        const code = event.error ?? "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError("Hãy cho phép quyền micro để nói là ghi nhé!");
        } else if (code === "no-speech") {
          setError("Chưa nghe rõ, bạn thử nói lại nha!");
        } else if (code === "network") {
          setError("Cần có mạng để nhận diện giọng nói.");
        } else if (code !== "aborted") {
          setError("Không nhận được giọng nói, thử lại nhé!");
        }
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setError("Không bật được micro lúc này.");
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
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
