"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function useSpeech(rate = 0.95) {
  const [mounted, setMounted] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [captionText, setCaptionText] = useState<string>("");
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return () => cancelAnimationFrame(id);
    }
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      cancelAnimationFrame(id);
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const hasTts = mounted && typeof window !== "undefined" && "speechSynthesis" in window;
  const hasTeluguVoice = mounted && voices.some((v) => v.lang.toLowerCase().startsWith("te"));
  const hasEnglishVoice = mounted && voices.some((v) => v.lang.toLowerCase().startsWith("en"));

  const hasStt =
    mounted &&
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, lang: "en-IN" | "te-IN"): { played: boolean; note?: string } => {
      setCaptionText(text);
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return { played: false, note: "Speech synthesis is unavailable in this browser. Caption displayed below." };
      }

      if (lang === "te-IN" && !hasTeluguVoice) {
        return {
          played: false,
          note: "No native Telugu (te-IN) voice is installed on this device OS. Showing bilingual captions instead.",
        };
      }

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.rate = rate;
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
      if (match) utter.voice = match;

      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
      return { played: true };
    },
    [hasTeluguVoice, rate, voices]
  );

  const startListening = useCallback(
    (lang: "en-IN" | "te-IN", onTranscript: (text: string) => void) => {
      if (typeof window === "undefined") return;
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) return;

      const rec = new Ctor();
      rec.lang = lang;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? "";
        if (transcript) onTranscript(transcript);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    },
    []
  );

  const stopListening = useCallback(() => {
    recRef.current?.stop();
    setListening(false);
  }, []);

  return {
    hasTts,
    hasTeluguVoice,
    hasEnglishVoice,
    hasStt,
    speaking,
    listening,
    captionText,
    speak,
    stop,
    startListening,
    stopListening,
  };
}
