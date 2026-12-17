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
  | { kind: 'verse'; id: string; loading?: boolean }
  | { kind: 'word'; wordKey: string; loading?: boolean }
  | { kind: 'line'; id: string; loading?: boolean }
  | null;

const MANIFEST_URL = '/audio/manifest.json';
const MAX_BLOB_CACHE_ENTRIES = 32;

let manifestPromise: Promise<AudioManifest | null> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let playbackToken = 0;

const audioBlobCache = new Map<string, string>();
const inFlightFetches = new Map<string, Promise<string | null>>();

function rememberAudioBlob(keyUrl: string, blobUrl: string): void {
  if (audioBlobCache.has(keyUrl)) {
    audioBlobCache.delete(keyUrl);
  }
  audioBlobCache.set(keyUrl, blobUrl);
  while (audioBlobCache.size > MAX_BLOB_CACHE_ENTRIES) {
    const oldestKey = audioBlobCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldBlobUrl = audioBlobCache.get(oldestKey);
    audioBlobCache.delete(oldestKey);
    if (oldBlobUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(oldBlobUrl);
    }
  }
}

async function resolveCachedAudioUrl(url: string): Promise<string | null> {
  const hit = audioBlobCache.get(url);
  if (hit) {
    rememberAudioBlob(url, hit);
    return hit;
  }

  const pending = inFlightFetches.get(url);
  if (pending) {
    return pending;
  }

  const task = fetch(url, { mode: 'cors' })
    .then(async (res) => {
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob.size) return null;
      const blobUrl = URL.createObjectURL(blob);
      rememberAudioBlob(url, blobUrl);
      return blobUrl;
    })
    .catch(() => null)
    .finally(() => {
      inFlightFetches.delete(url);
    });

  inFlightFetches.set(url, task);
  return task;
}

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
  return text
    .replace(/[—–]+/g, ', ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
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

export function prefetchVerseAudio(
  verse: VerseEntry,
  lang: SiteLanguage,
  manifest: AudioManifest | null
): void {
  if (typeof window === 'undefined') return;
  if (verse.lineMeaning?.trim()) {
    const lineUrl = buildTextAudioUrl('line', lang, verse.lineMeaning, verse.id);
    void resolveCachedAudioUrl(lineUrl);
  }
  const staticVerseUrl = resolveManifestAudioUrl(manifest?.verses?.[verse.id]);
  const shlokaUrl = staticVerseUrl || buildTextAudioUrl('shloka', 'hi', verse.devanagari, verse.id);
  void resolveCachedAudioUrl(shlokaUrl);
}

export function stopTextsAudio(): void {
  playbackToken += 1;
  if (activeAudioEl) {
    activeAudioEl.onplaying = null;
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
  onStart: () => void,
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
  utterance.onstart = () => {
    if (token === playbackToken) onStart();
  };
  utterance.onend = () => {
    if (token === playbackToken) onDone();
  };
  utterance.onerror = () => {
    if (token === playbackToken) onDone();
  };
  onStart();
  synth.speak(utterance);
}

function playSingleAudioUrl(
  url: string,
  token: number,
  onPlaying: () => void,
  onFinished: () => void,
  onError: () => void
): void {
  if (token !== playbackToken) return;
  const cachedBlob = audioBlobCache.get(url);
  if (cachedBlob) {
    rememberAudioBlob(url, cachedBlob);
    startAudioElement(cachedBlob, token, onPlaying, onFinished, onError);
    return;
  }

  resolveCachedAudioUrl(url).then((resolved) => {
    if (token !== playbackToken) return;
    if (!resolved) {
      onError();
      return;
    }
    startAudioElement(resolved, token, onPlaying, onFinished, onError);
  });
}

function startAudioElement(
  src: string,
  token: number,
  onPlaying: () => void,
  onFinished: () => void,
  onError: () => void
): void {
  if (token !== playbackToken) return;
  const audio = new Audio(src);
  activeAudioEl = audio;
  audio.onplaying = () => {
    if (token === playbackToken) onPlaying();
  };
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
  onPlaying: () => void,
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
    playSingleAudioUrl(url, token, onPlaying, onFinished, () => tryAt(index + 1));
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
  const serverUrl = buildTextAudioUrl('shloka', 'hi', verse.devanagari, verse.id);
  const staticUrl = resolveManifestAudioUrl(manifest?.verses?.[verse.id]);
  const primaryUrl = staticUrl || serverUrl;
  const isCached = Boolean(audioBlobCache.get(primaryUrl));

  onStateChange({ kind: 'verse', id: verse.id, loading: !isCached });

  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };
  const markPlaying = () => {
    if (token === playbackToken) onStateChange({ kind: 'verse', id: verse.id, loading: false });
  };

  const urls = staticUrl ? [staticUrl, serverUrl] : [serverUrl];
  playAudioWithFallback(urls, token, markPlaying, finish, () => {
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
  const wordText = cleanWordKey(gloss.wordDevanagari || gloss.word);
  const meaningText = cleanSpeechText(gloss.meaning);

  const wordUrl = buildTextAudioUrl('word', lang, wordText);
  const meaningUrl = buildTextAudioUrl('meaning', lang, meaningText);
  const isCached = Boolean(audioBlobCache.get(wordUrl));

  onStateChange({ kind: 'word', wordKey, loading: !isCached });

  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };
  const markPlaying = () => {
    if (token === playbackToken) onStateChange({ kind: 'word', wordKey, loading: false });
  };

  // Preload meaning clip concurrently while the Sanskrit word plays.
  if (meaningText) {
    void resolveCachedAudioUrl(meaningUrl);
  }

  const wordUrls = [wordUrl, resolveManifestAudioUrl(manifest?.words?.[wordText])];
  const meaningUrls = [meaningUrl, resolveManifestAudioUrl(manifest?.wordMeanings?.[lang]?.[meaningText])];

  const playMeaningPart = () => {
    if (token !== playbackToken) return;
    if (!meaningText) {
      finish();
      return;
    }
    playAudioWithFallback(meaningUrls, token, markPlaying, finish, () =>
      speakWithBrowserTts(meaningText, lang, token, markPlaying, finish)
    );
  };

  playAudioWithFallback(wordUrls, token, markPlaying, playMeaningPart, () =>
    speakWithBrowserTts(wordText, 'hi', token, markPlaying, playMeaningPart)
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
  const primaryUrl = buildTextAudioUrl('line', lang, lineMeaning, verseId);
  const isCached = Boolean(audioBlobCache.get(primaryUrl));

  onStateChange({ kind: 'line', id: verseId, loading: !isCached });

  const finish = () => {
    if (token === playbackToken) onStateChange(null);
  };
  const markPlaying = () => {
    if (token === playbackToken) onStateChange({ kind: 'line', id: verseId, loading: false });
  };

  const urls = [primaryUrl, resolveManifestAudioUrl(manifest?.lines?.[lang]?.[verseId])];

  playAudioWithFallback(urls, token, markPlaying, finish, () =>
    speakWithBrowserTts(lineMeaning, lang, token, markPlaying, finish)
  );
}
