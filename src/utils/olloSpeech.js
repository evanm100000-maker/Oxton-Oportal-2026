/**
 * Speech synthesis helper for Ollo using the browser Web Speech API.
 * Cleans markdown/UI formatting and safely handles browsers where speech is unavailable.
 */

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function cleanTextForSpeech(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*([^*]+?)\*/g, '$1')
    .replace(/•/g, ', ')
    .replace(/\bC4B\b/gi, 'C 4 B')
    .replace(/\bC4A\b/gi, 'C 4 A')
    .replace(/\bC6\b/gi, 'C 6')
    .replace(/\bC5\b/gi, 'C 5')
    .replace(/\bLOA\b/g, 'L O A')
    .replace(/\bUTC\b/g, 'U T C')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function pickOlloVoice() {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const preferredPatterns = [
    /Google US English/i,
    /Google UK English/i,
    /Microsoft (Aria|Guy|Jenny|Ryan|Sonia|Libby|Ana)/i,
    /Samantha|Daniel|Karen|Alex/i,
  ];

  for (const pattern of preferredPatterns) {
    const match = voices.find((v) => pattern.test(v.name) && /^en/i.test(v.lang));
    if (match) return match;
  }

  return voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
}

export function stopOlloSpeech() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore errors when stopping speech in restricted contexts
  }
}

export function speakOlloText(rawText, callbacks = {}) {
  const { onStart, onEnd, onError } = callbacks;
  const cleaned = cleanTextForSpeech(rawText);

  if (!isSpeechSupported() || !cleaned) {
    onError?.();
    return () => {};
  }

  try {
    window.speechSynthesis.cancel();

    const utterance = new window.SpeechSynthesisUtterance(cleaned);
    const voice = pickOlloVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 1.03;
    utterance.pitch = 1.12;
    utterance.volume = 1;

    let finished = false;
    const finish = (cb) => {
      if (finished) return;
      finished = true;
      cb?.();
    };

    utterance.onstart = () => {
      onStart?.();
    };
    utterance.onend = () => finish(onEnd);
    utterance.onerror = () => finish(onError || onEnd);

    window.speechSynthesis.speak(utterance);

    return () => {
      finished = true;
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // Ignore cancel errors
      }
    };
  } catch {
    onError?.();
    return () => {};
  }
}
