#!/usr/bin/env python3
"""
Incremental audio generator for Forgotten India's Ancient Texts.

Synthesizes compressed clips for:
  1. Full Sanskrit shlokas via `cowchant` (Vag-dhenu Chandas-aware engine behind sanskrit-tts-web).
  2. Isolated Sanskrit words (deduplicated) via `edge-tts` (`hi-IN-MadhurNeural`), `facebook/mms-tts-san`, or `cowchant`.
  3. English & Hindi word glosses and line meanings via natural neural `edge-tts` (`en-IN-NeerjaNeural` / `hi-IN-SwaraNeural`).

Only missing hashes are synthesized on each run, so appending new shlokas daily stays fast and small.
"""

from __future__ import annotations

import argparse
import asyncio
import csv
import hashlib
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

try:
    import yaml
except ImportError as exc:  # pragma: no cover
    raise SystemExit("PyYAML is required (install via `pip install pyyaml`).") from exc

ROOT_DIR = Path(__file__).resolve().parent.parent
CONTENT_TEXTS_DIR = ROOT_DIR / "content" / "texts"
AUDIO_OUT_DIR = ROOT_DIR / "frontend" / "public" / "audio"
MANIFEST_PATH = AUDIO_OUT_DIR / "manifest.json"

DEFAULT_EN_VOICE = "en-IN-NeerjaNeural"
DEFAULT_HI_VOICE = "hi-IN-SwaraNeural"
DEFAULT_SAN_WORD_VOICE = "hi-IN-MadhurNeural"


def normalize_key(text: str | None) -> str:
    cleaned = (text or "").strip()
    cleaned = re.sub(r"[।॥|]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip().lower()


def hash_text(text: str) -> str:
    return hashlib.sha1(normalize_key(text).encode("utf-8")).hexdigest()[:12]


def clean_devanagari_for_tts(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def clean_meaning_for_speech(text: str) -> str:
    s = (text or "").strip()
    s = s.replace(" / ", ", ").replace("/", ", ")
    s = s.replace("—", ", ").replace("(", ", ").replace(")", "")
    return re.sub(r"\s+", " ", s).strip()


def _find_existing_clip(folder: Path, stem: str) -> Path | None:
    for ext in ("mp3", "wav", "opus"):
        candidate = folder / f"{stem}.{ext}"
        if candidate.is_file() and candidate.stat().st_size > 0:
            return candidate
    return None


def collect_content_audio_items(
    content_dir: Path,
) -> tuple[list[dict], list[dict], dict[str, list[dict]], dict[str, list[dict]]]:
    """Collect verses, unique Sanskrit words, line meanings (en/hi), and word meanings (en/hi)."""
    verses: list[dict] = []
    seen_verse_ids: set[str] = set()
    word_map: dict[str, dict] = {}
    lines_by_lang: dict[str, list[dict]] = {"en": [], "hi": []}
    meanings_by_lang: dict[str, dict[str, dict]] = {"en": {}, "hi": {}}

    def register_line(lang_code: str, vid: str, text: str) -> None:
        clean = (text or "").strip()
        if not clean:
            return
        lines_by_lang[lang_code].append(
            {"verse_id": vid, "text": clean, "key": normalize_key(clean)}
        )

    def register_meaning(lang_code: str, text: str) -> None:
        clean = (text or "").strip()
        if not clean:
            return
        mhash = hash_text(f"{lang_code}:{clean}")
        meanings_by_lang[lang_code].setdefault(
            mhash,
            {"hash": mhash, "text": clean, "key": normalize_key(clean)},
        )

    for yaml_path in sorted(content_dir.glob("*.yaml")):
        raw = yaml.safe_load(yaml_path.read_text(encoding="utf-8"))
        if not isinstance(raw, dict):
            continue
        for item in raw.get("verses") or []:
            if not isinstance(item, dict):
                continue
            vid = str(item.get("verse_id") or "").strip()
            devanagari = clean_devanagari_for_tts(str(item.get("devanagari") or ""))
            if not vid or not devanagari or vid in seen_verse_ids:
                continue
            seen_verse_ids.add(vid)
            verses.append(
                {
                    "verse_id": vid,
                    "devanagari": devanagari,
                    "devanagari_key": normalize_key(devanagari),
                    "hash": hash_text(devanagari),
                }
            )
            register_line("en", vid, str(item.get("line_meaning") or ""))
            register_line("hi", vid, str(item.get("line_meaning_hi") or ""))

            for gloss in item.get("word_meanings") or []:
                if not isinstance(gloss, dict):
                    continue
                word_hi = clean_devanagari_for_tts(str(gloss.get("word_hi") or ""))
                word_iast = clean_devanagari_for_tts(str(gloss.get("word") or ""))
                primary = word_hi or word_iast
                if primary:
                    whash = hash_text(primary)
                    bucket = word_map.setdefault(
                        whash,
                        {"hash": whash, "tts_text": primary, "keys": set()},
                    )
                    if word_hi:
                        bucket["keys"].add(normalize_key(word_hi))
                    if word_iast:
                        bucket["keys"].add(normalize_key(word_iast))

                register_meaning("en", str(gloss.get("meaning") or ""))
                register_meaning("hi", str(gloss.get("meaning_hi") or ""))

    for csv_path in sorted(content_dir.glob("*.csv")):
        with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                vid = str(row.get("verse_id") or "").strip()
                devanagari = clean_devanagari_for_tts(str(row.get("devanagari") or ""))
                if not vid or not devanagari or vid in seen_verse_ids:
                    continue
                seen_verse_ids.add(vid)
                verses.append(
                    {
                        "verse_id": vid,
                        "devanagari": devanagari,
                        "devanagari_key": normalize_key(devanagari),
                        "hash": hash_text(devanagari),
                    }
                )
                register_line("en", vid, str(row.get("line_meaning_en") or ""))
                register_line("hi", vid, str(row.get("line_meaning_hi") or ""))

    words = [
        {"hash": entry["hash"], "tts_text": entry["tts_text"], "keys": sorted(entry["keys"])}
        for entry in word_map.values()
    ]
    meanings = {
        "en": list(meanings_by_lang["en"].values()),
        "hi": list(meanings_by_lang["hi"].values()),
    }
    return verses, words, lines_by_lang, meanings


def compress_wav_to_mp3(wav_path: Path, mp3_path: Path, bitrate: str = "32k") -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(wav_path),
        "-ac",
        "1",
        "-ar",
        "24000",
        "-b:a",
        bitrate,
        "-loglevel",
        "error",
        str(mp3_path),
    ]
    subprocess.run(cmd, check=True)


def _save_audio_array(audio_arr, sample_rate: int, out_path: Path, fmt: str, bitrate: str) -> None:
    import numpy as np
    import wave

    arr = np.asarray(audio_arr, dtype=np.float32).squeeze()
    peak = float(np.max(np.abs(arr))) if arr.size else 0.0
    if peak > 1.0:
        arr = arr / peak
    pcm16 = (np.clip(arr, -1.0, 1.0) * 32767.0).astype(np.int16)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    if fmt == "wav":
        with wave.open(str(out_path), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(int(sample_rate))
            wf.writeframes(pcm16.tobytes())
        return

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp_wav = Path(tmp.name)
    try:
        with wave.open(str(tmp_wav), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(int(sample_rate))
            wf.writeframes(pcm16.tobytes())
        compress_wav_to_mp3(tmp_wav, out_path, bitrate=bitrate)
    finally:
        tmp_wav.unlink(missing_ok=True)


async def _run_edge_tts_batch(jobs: list[tuple[str, str, str, Path]], label: str) -> None:
    try:
        import edge_tts
    except ImportError as exc:
        raise SystemExit(
            "Missing `edge-tts` package. Install it via `pip install edge-tts`."
        ) from exc

    sem = asyncio.Semaphore(4)
    done = 0
    total = len(jobs)

    async def worker(text: str, voice: str, rate: str, out_path: Path) -> None:
        nonlocal done
        out_path.parent.mkdir(parents=True, exist_ok=True)
        async with sem:
            comm = edge_tts.Communicate(clean_meaning_for_speech(text), voice=voice, rate=rate)
            await comm.save(str(out_path))
        done += 1
        if done % 25 == 0 or done == total:
            print(f"  Synthesized {label}: {done}/{total}")

    await asyncio.gather(*(worker(t, v, r, p) for (t, v, r, p) in jobs))


def build_manifest(
    verses: list[dict],
    words: list[dict],
    lines_by_lang: dict[str, list[dict]],
    meanings: dict[str, list[dict]],
    audio_dir: Path,
    default_fmt: str,
) -> dict:
    existing = {}
    manifest_file = audio_dir / "manifest.json"
    if manifest_file.is_file():
        try:
            existing = json.loads(manifest_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            existing = {}

    verses_map: dict[str, str] = dict(existing.get("verses") or {})
    words_map: dict[str, str] = dict(existing.get("words") or {})
    lines_map: dict[str, dict[str, str]] = {
        "en": dict((existing.get("lines") or {}).get("en") or {}),
        "hi": dict((existing.get("lines") or {}).get("hi") or {}),
    }
    word_meanings_map: dict[str, dict[str, str]] = {
        "en": dict((existing.get("wordMeanings") or {}).get("en") or {}),
        "hi": dict((existing.get("wordMeanings") or {}).get("hi") or {}),
    }

    for v in verses:
        hit = _find_existing_clip(audio_dir / "shlokas", v["hash"])
        if hit:
            rel = f"shlokas/{hit.name}"
            verses_map[v["verse_id"]] = rel
            if v["devanagari_key"]:
                verses_map[v["devanagari_key"]] = rel

    for w in words:
        hit = _find_existing_clip(audio_dir / "words", w["hash"])
        if hit:
            rel = f"words/{hit.name}"
            for key in w["keys"]:
                if key:
                    words_map[key] = rel

    for lang_code in ("en", "hi"):
        for line_item in lines_by_lang[lang_code]:
            hit = _find_existing_clip(audio_dir / "lines" / lang_code, line_item["verse_id"])
            if hit:
                rel = f"lines/{lang_code}/{hit.name}"
                lines_map[lang_code][line_item["verse_id"]] = rel
                if line_item["key"]:
                    lines_map[lang_code][line_item["key"]] = rel

        for m_item in meanings[lang_code]:
            hit = _find_existing_clip(audio_dir / "meanings" / lang_code, m_item["hash"])
            if hit:
                rel = f"meanings/{lang_code}/{hit.name}"
                if m_item["key"]:
                    word_meanings_map[lang_code][m_item["key"]] = rel

    return {
        "version": 1,
        "format": default_fmt,
        "verses": verses_map,
        "words": words_map,
        "lines": lines_map,
        "wordMeanings": word_meanings_map,
    }


def prune_orphans(
    audio_dir: Path,
    verses: list[dict],
    words: list[dict],
    lines_by_lang: dict[str, list[dict]],
    meanings: dict[str, list[dict]],
) -> int:
    valid_stems = {
        audio_dir / "shlokas": {v["hash"] for v in verses},
        audio_dir / "words": {w["hash"] for w in words},
        audio_dir / "lines" / "en": {l["verse_id"] for l in lines_by_lang["en"]},
        audio_dir / "lines" / "hi": {l["verse_id"] for l in lines_by_lang["hi"]},
        audio_dir / "meanings" / "en": {m["hash"] for m in meanings["en"]},
        audio_dir / "meanings" / "hi": {m["hash"] for m in meanings["hi"]},
    }
    removed = 0
    for folder, stems in valid_stems.items():
        if not folder.exists():
            continue
        for file_path in folder.iterdir():
            if file_path.is_file() and file_path.stem not in stems:
                file_path.unlink()
                removed += 1
    return removed


def main() -> None:
    parser = argparse.ArgumentParser(description="Incremental audio generator for Ancient Texts.")
    parser.add_argument("--content-dir", type=Path, default=CONTENT_TEXTS_DIR)
    parser.add_argument("--out-dir", type=Path, default=AUDIO_OUT_DIR)
    parser.add_argument("--device", default="cpu", choices=["cpu", "cuda", "mps"])
    parser.add_argument("--meter", default="auto", help="CowChant meter (default: auto)")
    parser.add_argument("--shloka-engine", default="cowchant", choices=["cowchant", "skip"])
    parser.add_argument("--word-engine", default="edge", choices=["edge", "mms", "cowchant", "skip"])
    parser.add_argument(
        "--include-meanings",
        action="store_true",
        default=True,
        help="Generate warm EN & HI neural MP3s via edge-tts for line meanings & word glosses.",
    )
    parser.add_argument("--skip-meanings", action="store_true", help="Skip EN/HI meaning audio.")
    parser.add_argument("--format", default="auto", choices=["auto", "mp3", "wav"])
    parser.add_argument("--bitrate", default="32k")
    parser.add_argument("--dry-run", action="store_true", help="Report counts without synthesizing.")
    parser.add_argument("--export-pending", type=Path, default=None, help="Write uncached verses JSON.")
    parser.add_argument("--prune", action="store_true", help="Remove orphaned audio files not in content.")
    args = parser.parse_args()

    fmt = args.format
    if fmt == "auto":
        fmt = "mp3" if shutil.which("ffmpeg") else "wav"
    if args.shloka_engine != "skip" and fmt == "mp3" and not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg is required for CowChant --format mp3 (install ffmpeg or pass --format wav).")

    verses, words, lines_by_lang, meanings = collect_content_audio_items(args.content_dir)
    shlokas_dir = args.out_dir / "shlokas"
    words_dir = args.out_dir / "words"

    pending_verses = (
        []
        if args.shloka_engine == "skip"
        else [v for v in verses if _find_existing_clip(shlokas_dir, v["hash"]) is None]
    )
    pending_words = (
        []
        if args.word_engine == "skip"
        else [w for w in words if _find_existing_clip(words_dir, w["hash"]) is None]
    )

    generate_meanings = args.include_meanings and not args.skip_meanings
    edge_jobs: list[tuple[str, str, str, Path]] = []
    if generate_meanings:
        for lang_code, voice in (("en", DEFAULT_EN_VOICE), ("hi", DEFAULT_HI_VOICE)):
            for line_item in lines_by_lang[lang_code]:
                if _find_existing_clip(args.out_dir / "lines" / lang_code, line_item["verse_id"]) is None:
                    edge_jobs.append(
                        (
                            line_item["text"],
                            voice,
                            "-4%",
                            args.out_dir / "lines" / lang_code / f"{line_item['verse_id']}.mp3",
                        )
                    )
            for m_item in meanings[lang_code]:
                if _find_existing_clip(args.out_dir / "meanings" / lang_code, m_item["hash"]) is None:
                    edge_jobs.append(
                        (
                            m_item["text"],
                            voice,
                            "-4%",
                            args.out_dir / "meanings" / lang_code / f"{m_item['hash']}.mp3",
                        )
                    )

    print(
        f"Found {len(verses)} verse(s), {len(words)} unique Sanskrit word(s), "
        f"{len(lines_by_lang['en'])}+{len(lines_by_lang['hi'])} line meaning(s), "
        f"{len(meanings['en'])}+{len(meanings['hi'])} unique gloss(es)."
    )
    print(
        f"Pending synthesis -> {len(pending_verses)} verse(s), {len(pending_words)} word(s), "
        f"{len(edge_jobs)} EN/HI meaning clip(s)."
    )

    if args.export_pending:
        args.export_pending.parent.mkdir(parents=True, exist_ok=True)
        args.export_pending.write_text(
            json.dumps(
                {"format": fmt, "verses": pending_verses, "words": pending_words},
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )
        print(f"Exported pending items to {args.export_pending}")

    if args.dry_run:
        return

    if pending_verses:
        try:
            from cowchant.engine import CowChant
        except ImportError as exc:
            raise SystemExit(
                "Missing `cowchant` package. Install it in your Python/Colab env (`pip install cowchant`) "
                "or pass `--shloka-engine skip`."
            ) from exc

        engine = CowChant(device=args.device)
        for idx, v in enumerate(pending_verses, start=1):
            out_file = shlokas_dir / f"{v['hash']}.{fmt}"
            kwargs = {} if args.meter == "auto" else {"meter": args.meter}
            sr, audio = engine.chant(v["devanagari"], **kwargs)
            _save_audio_array(audio, sr, out_file, fmt=fmt, bitrate=args.bitrate)
            if idx % 10 == 0 or idx == len(pending_verses):
                print(f"  Synthesized verses: {idx}/{len(pending_verses)}")

    if pending_words:
        if args.word_engine == "edge":
            word_jobs = [
                (w["tts_text"], DEFAULT_SAN_WORD_VOICE, "-10%", words_dir / f"{w['hash']}.mp3")
                for w in pending_words
            ]
            asyncio.run(_run_edge_tts_batch(word_jobs, "Sanskrit words (edge-tts)"))
        elif args.word_engine == "mms":
            from transformers import pipeline

            synth = pipeline("text-to-speech", model="facebook/mms-tts-san", device=args.device)
            for idx, w in enumerate(pending_words, start=1):
                out_file = words_dir / f"{w['hash']}.{fmt}"
                res = synth(w["tts_text"])
                _save_audio_array(
                    res["audio"],
                    res["sampling_rate"],
                    out_file,
                    fmt=fmt,
                    bitrate=args.bitrate,
                )
                if idx % 25 == 0 or idx == len(pending_words):
                    print(f"  Synthesized words: {idx}/{len(pending_words)}")
        else:
            from cowchant.engine import CowChant

            engine = CowChant(device=args.device)
            for idx, w in enumerate(pending_words, start=1):
                out_file = words_dir / f"{w['hash']}.{fmt}"
                sr, audio = engine.chant(w["tts_text"])
                _save_audio_array(audio, sr, out_file, fmt=fmt, bitrate=args.bitrate)
                if idx % 25 == 0 or idx == len(pending_words):
                    print(f"  Synthesized words: {idx}/{len(pending_words)}")

    if edge_jobs:
        asyncio.run(_run_edge_tts_batch(edge_jobs, "EN/HI meaning clips (edge-tts)"))

    if args.prune:
        removed = prune_orphans(args.out_dir, verses, words, lines_by_lang, meanings)
        print(f"Pruned {removed} orphaned audio file(s).")

    manifest = build_manifest(verses, words, lines_by_lang, meanings, args.out_dir, fmt)
    args.out_dir.mkdir(parents=True, exist_ok=True)
    (args.out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Updated {args.out_dir / 'manifest.json'}: "
        f"{len(manifest['verses'])} verse keys, {len(manifest['words'])} word keys, "
        f"{len(manifest['lines']['en'])}/{len(manifest['lines']['hi'])} EN/HI line keys."
    )


if __name__ == "__main__":
    main()
