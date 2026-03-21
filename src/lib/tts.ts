let polishVoice: SpeechSynthesisVoice | null = null;
let voicesLoaded = false;

function loadVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const update = () => {
    const voices = speechSynthesis.getVoices();
    polishVoice =
      voices.find((v) => v.lang === 'pl-PL') ??
      voices.find((v) => v.lang.startsWith('pl')) ??
      null;
    voicesLoaded = true;
  };

  update();

  if (!voicesLoaded || speechSynthesis.getVoices().length === 0) {
    speechSynthesis.addEventListener('voiceschanged', update, { once: true });
  }
}

if (typeof window !== 'undefined') {
  loadVoices();
}

/**
 * Speak Polish text using the Web Speech API.
 * Cancels any currently playing speech before starting.
 *
 * @param text - The Polish text to speak
 * @param rate - Speech rate (0.1 to 10, default 0.85 for learner-friendly pace)
 */
export function speakPolish(text: string, rate: number = 0.85): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'pl-PL';
  utterance.rate = rate;
  utterance.pitch = 1;
  utterance.volume = 1;

  if (polishVoice) {
    utterance.voice = polishVoice;
  }

  speechSynthesis.speak(utterance);
}

/**
 * Stop any currently playing speech.
 */
export function stopSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
}

/**
 * Check if TTS is supported in the current browser.
 */
export function isTTSSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}
