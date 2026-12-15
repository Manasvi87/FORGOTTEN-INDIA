import { API_BASE_URL } from '../api/client';
import type { VerseEntry, WordGloss } from '../data/texts';
import type { SiteLanguage } from '../i18n/LanguageContext';
import { synthesizeVerseWavUrl, type VagdhenuProgress } from './vagdhenuBrowser';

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

export interface PlayVerseOptions {
  mode?: 'auto' | 'quick' | 'vagdhenu';
  onProgress?: (status: VagdhenuProgress | null) => void;
}

const MANIFEST_URL = '/audio/manifest.json';

function resolveManifestAudioUrl(relPath: string | undefined): string | undefined {
  if (!relPath) return undefined;
  return relPath.startsWith('/') || relPath.startsWith('http')
    ? relPath
    : `/audio/${relPath}`;
}

let manifestPromise: Promise<AudioManifest | null> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let playbackToken = 0;

function pickPreferredVoice(
  voices: SpeechSynthesisVoice[],
  lang: SiteLanguage | 'sanskrit'
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const preferredCodes =
    lang === 'sanskrit' || lang === 'hi'
      ? ['sa-in', 'hi-in', 'en-in']
      : ['en-in', 'en-gb', 'en-us'];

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
  kind: 'word' | 'meaning' | 'line',
  lang: SiteLanguage,
  text: string,
  verseId?: string
): string {
  const params = new URLSearchParams({
    kind,
    lang,
    text: cleanSpeechText(text).slice(0, 450),
  });
  if (kind === 'line' && verseId) {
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
  lang: SiteLanguage | 'sanskrit',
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
  utterance.rate = lang === 'sanskrit' ? 0.84 : 0.92;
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
  options?: PlayVerseOptions
): void {
  stopTextsAudio();
  const token = playbackToken;
  const target: AudioPlaybackTarget = { kind: 'verse', id: verse.id };
  const finish = () => {
    options?.onProgress?.(null);
    if (token === playbackToken) onStateChange(null);
  };

  onStateChange(target);

  const staticUrl = resolveManifestAudioUrl(manifest?.verses?.[verse.id]);
  if (staticUrl) {
    playAudioWithFallback([staticUrl], token, finish, () =>
      speakWithBrowserTts(verse.devanagari, 'sanskrit', token, finish)
    );
    return;
  }

  if (options?.mode === 'quick') {
    const quickUrl = buildTextAudioUrl('word', 'hi', verse.devanagari);
    playAudioWithFallback([quickUrl], token, finish, () =>
      speakWithBrowserTts(verse.devanagari, 'sanskrit', token, finish)
    );
    return;
  }

  options?.onProgress?.({
    stage: 'loading',
    message: 'Preparing Sanskrit chant...',
    progress: 0,
  });

  synthesizeVerseWavUrl(verse.devanagari, (st) => {
    if (token === playbackToken) {
      options?.onProgress?.(st);
    }
  })
    .then((blobUrl) => {
      if (token !== playbackToken) return;
      options?.onProgress?.(null);
      playSingleAudioUrl(blobUrl, token, finish, () => {
        const fallbackUrl = buildTextAudioUrl('word', 'hi', verse.devanagari);
        playAudioWithFallback([fallbackUrl], token, finish, () =>
          speakWithBrowserTts(verse.devanagari, 'sanskrit', token, finish)
        );
      });
    })
    .catch(() => {
      if (token !== playbackToken) return;
      options?.onProgress?.(null);
      const fallbackUrl = buildTextAudioUrl('word', 'hi', verse.devanagari);
      playAudioWithFallback([fallbackUrl], token, finish, () =>
        speakWithBrowserTts(verse.devanagari, 'sanskrit', token, finish)
      );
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

  const wordText = cleanWordKey(gloss.word);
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
    speakWithBrowserTts(wordText, 'sanskrit', token, playMeaningPart)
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
