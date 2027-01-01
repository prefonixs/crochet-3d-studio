import { useCallback, useEffect, useRef, useState } from 'react';
import type { Terminology } from '../db/types';

interface SpeechRecognitionResultItem {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionResultItem;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

function convertNumberWords(text: string): string {
  // Handle compound tens + ones first: "twenty four" -> "24"
  const compoundRegex = new RegExp(
    `\\b(${Object.keys(TENS).join('|')})[-\\s]+(${Object.keys(ONES)
      .filter((k) => ONES[k] >= 1 && ONES[k] <= 9)
      .join('|')})\\b`,
    'gi'
  );
  let out = text.replace(compoundRegex, (_m, tens: string, ones: string) =>
    String(TENS[tens.toLowerCase()] + ONES[ones.toLowerCase()])
  );

  // Standalone tens and ones
  const singleRegex = new RegExp(
    `\\b(${[...Object.keys(TENS), ...Object.keys(ONES)].join('|')})\\b`,
    'gi'
  );
  out = out.replace(singleRegex, (m) => {
    const k = m.toLowerCase();
    if (k in TENS) return String(TENS[k]);
    if (k in ONES) return String(ONES[k]);
    return m;
  });

  // Common homophone "to" only when directly before crochet terms? Leave "to" safe.
  return out;
}

export function spokenToCrochetShorthand(
  transcript: string,
  terminology: Terminology
): { text: string; insertNextRow: boolean } {
  let s = transcript.trim().toLowerCase();
  if (!s) return { text: '', insertNextRow: false };

  // Strip trailing sentence punctuation that browsers insert
  s = s.replace(/[.!?]+$/g, '').trim();

  let insertNextRow = false;
  if (/^(?:next|new)\s+(?:row|round)\b/.test(s)) {
    insertNextRow = true;
    s = s.replace(/^(?:next|new)\s+(?:row|round)\b[,:\s]*/, '');
  }

  s = convertNumberWords(s);

  // Row/Round labels: "row 5" -> "R5: "
  s = s.replace(/\b(?:row|round)\s+(\d+)\b[,:\s]*/g, 'R$1: ');

  // Grouping & punctuation
  s = s.replace(/\bopen\s+(?:bracket|parenthesis|parentheses|paren)\b/g, ' ( ');
  s = s.replace(/\bclose\s+(?:bracket|parenthesis|parentheses|paren)\b/g, ' ) ');
  s = s.replace(/\bcomma\b/g, ', ');

  // Loop modifiers
  s = s.replace(/\bback\s+loop(?:\s+only)?\b/g, 'BLO');
  s = s.replace(/\bfront\s+loop(?:\s+only)?\b/g, 'FLO');

  // Stitch phrases (longest phrases first to avoid partial matches)
  const scTerm = terminology === 'US' ? 'sc' : 'dc';
  const hdcTerm = terminology === 'US' ? 'hdc' : 'htr';

  s = s.replace(/\bmagic\s+(?:ring|circle)\b/g, 'mr');
  s = s.replace(/\bhalf\s+double\s+crochet\b/g, hdcTerm);
  s = s.replace(/\bhalf\s+treble(?:\s+crochet)?\b/g, hdcTerm);
  s = s.replace(/\bdouble\s+treble(?:\s+crochet)?\b/g, 'dtr');
  s = s.replace(/\bsingle\s+crochet\b/g, scTerm);
  s = s.replace(/\bdouble\s+crochet\b/g, 'dc');
  s = s.replace(/\btreble(?:\s+crochet)?\b/g, 'tr');
  s = s.replace(/\bslip\s+stitch\b/g, 'sl st');
  s = s.replace(/\bchains?\b/g, 'ch');
  s = s.replace(/\bskips?\b/g, 'sk');
  s = s.replace(/\bincreases?\b/g, 'inc');
  s = s.replace(/\bdecreases?\b/g, 'dec');

  // Multipliers: "times 6", "repeat 6" -> "x6"
  s = s.replace(/\b(?:times|repeat|by)\s+(\d+)\b/g, 'x$1');

  // Clean spacing around parentheses, commas, and colons
  s = s
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s+,/g, ',')
    .replace(/,\s*/g, ', ')
    .replace(/:\s+/g, ': ')
    .trim();

  return { text: s, insertNextRow };
}

function mapSpeechError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission denied.';
    case 'no-speech':
      return 'No speech detected — tap mic and speak clearly.';
    case 'network':
      return 'Network required for browser speech recognition.';
    case 'audio-capture':
      return 'No microphone found on this device.';
    default:
      return 'Voice dictation stopped.';
  }
}

export interface UseVoiceDictationOptions {
  terminology: Terminology;
  onDictated: (shorthand: string) => void;
  onNextRow: () => void;
}

export function useVoiceDictation({
  terminology,
  onDictated,
  onNextRow,
}: UseVoiceDictationOptions) {
  const supported = isSpeechRecognitionSupported();
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const callbacksRef = useRef({ terminology, onDictated, onNextRow });
  callbacksRef.current = { terminology, onDictated, onNextRow };

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already-stopped errors
    }
    recognitionRef.current = null;
    setListening(false);
    setInterimTranscript('');
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }

    setError(null);
    setInterimTranscript('');

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const phrase = result[0]?.transcript ?? '';
        if (result.isFinal) {
          const { terminology: term, onDictated: emit, onNextRow: nextRow } =
            callbacksRef.current;
          const mapped = spokenToCrochetShorthand(phrase, term);
          if (mapped.insertNextRow) {
            nextRow();
          }
          if (mapped.text) {
            emit(`${mapped.text} `);
          }
        } else {
          interim += phrase;
        }
      }
      setInterimTranscript(interim.trim());
    };

    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        setError(mapSpeechError(event.error));
      }
      setListening(false);
      setInterimTranscript('');
    };

    recognition.onend = () => {
      setListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError('Could not start microphone dictation.');
      setListening(false);
      recognitionRef.current = null;
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (listening) {
      stopListening();
    } else {
      startListening();
    }
  }, [listening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  return {
    supported,
    listening,
    interimTranscript,
    error,
    toggleListening,
    clearError: () => setError(null),
  };
}
