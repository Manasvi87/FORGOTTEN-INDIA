export interface VagdhenuProgress {
  stage: string;
  message: string;
  progress: number;
}

interface ChantResultLike {
  url: string | null;
  blob: Blob | null;
  durationSec: number;
}

interface SanskritTtsVoiceLike {
  chant(
    text: string,
    options?: {
      onProgress?: (status: VagdhenuProgress) => void;
      speed?: number;
      nfe?: number;
    }
  ): Promise<ChantResultLike>;
}

const VAGDHENU_CACHE_NAME = 'vagdhenu-models-v10';
const MAX_SYNTH_CACHE_ENTRIES = 24;

let voicePromise: Promise<SanskritTtsVoiceLike> | null = null;
const synthesizedVerseUrls = new Map<string, string>();
const inFlightSyntheses = new Map<string, Promise<string>>();

function normalizeVerseText(devanagari: string): string {
  const cleaned = devanagari.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.endsWith('॥') || cleaned.endsWith('।') ? cleaned : `${cleaned} ॥`;
}

function rememberSynthesizedUrl(key: string, url: string): void {
  if (synthesizedVerseUrls.has(key)) {
    synthesizedVerseUrls.delete(key);
  }
  synthesizedVerseUrls.set(key, url);
  while (synthesizedVerseUrls.size > MAX_SYNTH_CACHE_ENTRIES) {
    const oldestKey = synthesizedVerseUrls.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestUrl = synthesizedVerseUrls.get(oldestKey);
    synthesizedVerseUrls.delete(oldestKey);
    if (oldestUrl && oldestUrl.startsWith('blob:')) {
      URL.revokeObjectURL(oldestUrl);
    }
  }
}

export async function hasCachedVagdhenuModels(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const cache = await caches.open(VAGDHENU_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length >= 3;
  } catch {
    return false;
  }
}

export async function shouldPromptBeforeEngineDownload(): Promise<boolean> {
  if (await hasCachedVagdhenuModels()) return false;
  if (typeof window === 'undefined') return false;

  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const eff = nav.connection?.effectiveType;
  if (nav.connection?.saveData || eff === 'slow-2g' || eff === '2g' || eff === '3g') {
    return true;
  }

  const narrowOrTouch =
    Boolean(window.matchMedia?.('(max-width: 820px)').matches) ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return narrowOrTouch;
}

async function getVoiceInstance(): Promise<SanskritTtsVoiceLike> {
  if (!voicePromise) {
    voicePromise = (async () => {
      const mod = await import('../vendor/sanskrit-tts-web.mjs');
      return mod.sanskritTts({
        backend: 'wasm',
        baseUrl: 'wasm',
        lazy: true,
        nfe: 7,
        speed: 0.9,
      });
    })().catch((err) => {
      voicePromise = null;
      throw err;
    });
  }
  return voicePromise;
}

export async function synthesizeVerseWavUrl(
  devanagari: string,
  onProgress?: (status: VagdhenuProgress) => void
): Promise<string> {
  const normalized = normalizeVerseText(devanagari);
  if (!normalized) {
    throw new Error('Cannot synthesize empty verse text.');
  }

  const cachedUrl = synthesizedVerseUrls.get(normalized);
  if (cachedUrl) {
    // Refresh LRU recency.
    rememberSynthesizedUrl(normalized, cachedUrl);
    return cachedUrl;
  }

  const pending = inFlightSyntheses.get(normalized);
  if (pending) {
    return pending;
  }

  const task = (async () => {
    const voice = await getVoiceInstance();
    const res = await voice.chant(normalized, { onProgress });
    const url =
      res.url ?? (res.blob ? URL.createObjectURL(res.blob) : '');
    if (!url) {
      throw new Error('No audio URL produced by Vagdhenu.');
    }
    rememberSynthesizedUrl(normalized, url);
    return url;
  })().finally(() => {
    inFlightSyntheses.delete(normalized);
  });

  inFlightSyntheses.set(normalized, task);
  return task;
}
