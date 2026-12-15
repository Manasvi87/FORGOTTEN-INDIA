import { API_BASE_URL } from '../api/client';
import type { VerseEntry, WordGloss } from '../data/texts';
import type { SiteLanguage } from '../i18n/LanguageContext';

export interface AudioManifest {
  version: number;
  format: string;
  verses: Record<string, string>;
  words: Record<string, string>;
  lines?: {
    en?: Record<string, string>;
    hi?: Record<string, string>;
  };
  wordMeanings?: {
    en?: Record<string, string>;
    hi?: Record<string, string>;
  };
}

export type AudioPlaybackTarget =
  | { kind: 'verse'; id: string }
  | { kind: 'word'; wordKey: string }
  | { kind: 'line'; id: string }
  | null;

const MANIFEST_URL = '/audio/manifest.json';

let manifestPromise: Promise<AudioManifest | null> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let playbackToken = 0;

function resolveManifestAudioUrl(relPath: string | undefined): string | undefined {
  if (!relPath) return undefined;
  return relPath.startsWith('/') || relPath.startsWith('http')
    ? relPath
    : `/audio/${relPath}`;
}

function pickPreferredVoice(
  voices: SpeechSynthesisVoice[],
  lang: SiteLanguage
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const preferredCodes =
    lang === 'hi' ? ['hi-in', 'en-in'] : ['en-in', 'en-gb', 'en-us'];

  for (const code of preferredCodes) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(code));
    if (match) return match;
  }

  const basePrefix = lang === 'en' ? 'en' : 'hi';
  return voices.find((v) => v.lang.toLowerCase().startsWith(basePrefix)) ?? null;
}

export function cleanWordKey(word: string): string {
  return word.replace(/[।॥\s]+/g, ' ').trim();
}

export function cleanSpeechText(text: string): string {
  return text.replace(/\s*\/\s*/g, ', ').replace(/\s+/g, ' ').trim();
}

export function buildTextAudioUrl(
  kind: 'word' | 'meaning' | 'line' | 'shloka',
  lang: SiteLanguage,
  text: string,
  verseId?: string
): string {
  const limit = kind === 'shloka' ? 1400 : 450;
  const trimmed =
    kind === 'shloka'
      ? text.replace(/\s+/g, ' ').trim().slice(0, limit)
      : cleanSpeechText(text).slice(0, limit);
  const params = new URLSearchParams({
    kind,
    lang,
    text: trimmed,
  });
  if ((kind === 'line' || kind === 'shloka') && verseId) {
    params.set('verse_id', verseId);
  }
  return `${API_BASE_URL}/api/texts/audio/?${params.toString()}`;
}

export async function loadAudioManifest(): Promise<AudioManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch(MANIFEST_URL)
      .then((res) => (res.ok ? (res.json() as Promise<AudioManifest>) : null))
      .catch(() => null);
  }
  return manifestPromise;
}

export function stopTextsAudio(): void {
  playbackToken += 1;
  if (activeAudioEl) {
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserTts(
  text: string,
  lang: SiteLanguage,
  token: number,
  onDone: () => void
): void {
  if (
    token !== playbackToken ||
    typeof window === 'undefined' ||
    !('speechSynthesis' in window)
  ) {
    onDone();
    return;
  }

  const clean = cleanSpeechText(text);
  if (!clean) {
    onDone();
    return;
  }

  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = lang === 'en' ? 'en-IN' : 'hi-IN';
  utterance.rate = 0.92;
  const preferredVoice = pickPreferredVoice(synth.getVoices(), lang);
  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }
  utterance.onend = () => {
    if (token === playbackToken) onDone();
  };
  utterance.onerror = () => {
    if (token === playbackToken) onDone();
  };
  synth.speak(utterance);
}

function playSingleAudioUrl(
  url: string,
  token: number,
  onFinished: () => void,
  onError: () => void
): void {
  if (token !== playbackToken) return;
  const audio = new Audio(url);
  activeAudioEl = audio;
  audio.onended = () => {
    if (activeAudioEl === audio) activeAudioEl = null;
    if (token === playbackToken) onFinished();
  };
  audio.onerror = () => {
    if (activeAudioEl === audio) activeAudioEl = null;
    if (token === playbackToken) onError();
  };
  audio.play().catch(() => {
    if (activeAudioEl === audio) activeAudioEl = null;
    if (token === playbackToken) onError();
  });
}

function playAudioWithFallback(
  urls: Array<string | undefined>,
  token: number,
  onFinished: () => void,
  onAllFailed: () => void
): void {
  const candidates = urls.filter((u): u is string => Boolean(u));
  const tryAt = (index: number) => {
    if (token !== playbackToken) return;
    const url = candidates[index];
    if (!url) {
      onAllFailed();
      return;
    }
    playSingleAudioUrl(url, token, onFinished, () => tryAt(index + 1));
  };
  tryAt(0);
}

export function playVerseSanskrit(
  verse: VerseEntry,
  manifest: AudioManifest | null,
  onStateChange: (target: AudioPlaybackTarget) => void,
  onUnavailable?: () => void
): void {
  stopTextsAudio();
  const token = playbackToken;
  const target: AudioPlaybackTarget = { kind: 'verse', id: verse.id };
  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };

  onStateChange(target);

  const serverUrl = buildTextAudioUrl('shloka', 'hi', verse.devanagari, verse.id);
  const staticUrl = resolveManifestAudioUrl(manifest?.verses?.[verse.id]);

  // Play pre-generated Vagdhenu chant from server/Neon storage or local static fallback only.
  const urls = staticUrl ? [staticUrl, serverUrl] : [serverUrl];
  playAudioWithFallback(urls, token, finish, () => {
    if (token === playbackToken) {
      onStateChange(null);
      onUnavailable?.();
    }
  });
}

export function playWordAndMeaning(
  gloss: WordGloss,
  wordKey: string,
  lang: SiteLanguage,
  manifest: AudioManifest | null,
  onStateChange: (target: AudioPlaybackTarget) => void
): void {
  stopTextsAudio();
  const token = playbackToken;
  const target: AudioPlaybackTarget = { kind: 'word', wordKey };
  onStateChange(target);

  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };

  const wordText = cleanWordKey(gloss.wordDevanagari || gloss.word);
  const meaningText = cleanSpeechText(gloss.meaning);

  const wordUrls = [
    buildTextAudioUrl('word', lang, wordText),
    resolveManifestAudioUrl(manifest?.words?.[wordText]),
  ];
  const meaningUrls = [
    buildTextAudioUrl('meaning', lang, meaningText),
    resolveManifestAudioUrl(manifest?.wordMeanings?.[lang]?.[meaningText]),
  ];

  const playMeaningPart = () => {
    if (token !== playbackToken) return;
    if (!meaningText) {
      finish();
      return;
    }
    playAudioWithFallback(meaningUrls, token, finish, () =>
      speakWithBrowserTts(meaningText, lang, token, finish)
    );
  };

  playAudioWithFallback(wordUrls, token, playMeaningPart, () =>
    speakWithBrowserTts(wordText, 'hi', token, playMeaningPart)
  );
}

export function playLineMeaning(
  verseId: string,
  lineMeaning: string,
  lang: SiteLanguage,
  manifest: AudioManifest | null,
  onStateChange: (target: AudioPlaybackTarget) => void
): void {
  stopTextsAudio();
  const token = playbackToken;
  const target: AudioPlaybackTarget = { kind: 'line', id: verseId };
  onStateChange(target);

  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };

  const urls = [
    buildTextAudioUrl('line', lang, lineMeaning, verseId),
    resolveManifestAudioUrl(manifest?.lines?.[lang]?.[verseId]),
  ];

  playAudioWithFallback(urls, token, finish, () =>
    speakWithBrowserTts(lineMeaning, lang, token, finish)
  );
}
