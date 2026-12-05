"""Pure-Python parser to import starter traditions directly from frontend TypeScript files."""

import json
import re
from pathlib import Path


def _extract_balanced_literal(source: str, marker: str) -> str:
    """Extract a balanced `[...]` or `{...}` literal immediately following `=` after `marker`."""
    idx = source.find(marker)
    if idx == -1:
        raise ValueError(f"Could not find marker '{marker}' in TypeScript source.")

    eq_idx = source.find("=", idx + len(marker))
    if eq_idx == -1:
        raise ValueError(f"Could not find '=' after '{marker}'.")

    pos = eq_idx + 1
    while pos < len(source) and source[pos] not in "[{":
        pos += 1
    if pos >= len(source):
        raise ValueError(f"No object/array literal found after '{marker}'.")

    open_ch = source[pos]
    close_ch = "]" if open_ch == "[" else "}"
    depth = 0
    in_string: str | None = None
    escaped = False

    for i in range(pos, len(source)):
        ch = source[i]
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == in_string:
                in_string = None
            continue

        if ch in ("'", '"', "`"):
            in_string = ch
        elif ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return source[pos : i + 1]

    raise ValueError(f"Unbalanced literal starting at {pos} for '{marker}'.")


def _ts_literal_to_json(literal: str):
    """Convert a TypeScript object/array literal (single quotes, unquoted keys, trailing commas) to Python data."""
    out: list[str] = []
    i = 0
    n = len(literal)

    while i < n:
        ch = literal[i]

        # Line comments outside strings
        if ch == "/" and i + 1 < n and literal[i + 1] == "/":
            while i < n and literal[i] != "\n":
                i += 1
            continue

        # Quoted strings -> always emit valid JSON double-quoted strings
        if ch in ("'", '"'):
            quote = ch
            i += 1
            chars: list[str] = []
            while i < n:
                c = literal[i]
                if c == "\\" and i + 1 < n:
                    nxt = literal[i + 1]
                    if nxt == "'":
                        chars.append("'")
                    elif nxt == '"':
                        chars.append('\\"')
                    elif nxt in ("n", "r", "t", "\\", "/"):
                        chars.append("\\" + nxt)
                    else:
                        chars.append(nxt)
                    i += 2
                    continue
                if c == quote:
                    i += 1
                    break
                if c == '"':
                    chars.append('\\"')
                elif c == "\n":
                    chars.append("\\n")
                elif c == "\r":
                    pass
                else:
                    chars.append(c)
                i += 1
            out.append('"' + "".join(chars) + '"')
            continue

        # Unquoted object keys like `id:` or `shortSummary:`
        if ch.isalpha() or ch == "_":
            start = i
            while i < n and (literal[i].isalnum() or literal[i] in ("_", "$")):
                i += 1
            ident = literal[start:i]
            j = i
            while j < n and literal[j] in (" ", "\t", "\r", "\n"):
                j += 1
            if j < n and literal[j] == ":":
                out.append(f'"{ident}"')
            else:
                out.append(ident)
            continue

        out.append(ch)
        i += 1

    cleaned = "".join(out)
    # Remove trailing commas before `]` or `}` outside strings
    cleaned = re.sub(r",(\s*[}\]])", r"\1", cleaned)
    return json.loads(cleaned)


def load_frontend_traditions(frontend_dir: Path) -> tuple[list[dict], dict[str, dict]]:
    """Load `TRADITIONS` from `traditions.ts` and Hindi map `TRADITIONS_HI` from `translationsHi.ts`."""
    traditions_path = frontend_dir / "src" / "data" / "traditions.ts"
    hi_path = frontend_dir / "src" / "data" / "translationsHi.ts"

    ts_source = traditions_path.read_text(encoding="utf-8")
    traditions_literal = _extract_balanced_literal(ts_source, "export const TRADITIONS")
    traditions_data = _ts_literal_to_json(traditions_literal)

    hi_data: dict[str, dict] = {}
    if hi_path.exists():
        hi_source = hi_path.read_text(encoding="utf-8")
        hi_literal = _extract_balanced_literal(hi_source, "const TRADITIONS_HI")
        hi_data = _ts_literal_to_json(hi_literal)

    return traditions_data, hi_data


def _load_ts_export(
    source_path: Path, marker: str
):
    ts_source = source_path.read_text(encoding="utf-8")
    literal = _extract_balanced_literal(ts_source, marker)
    return _ts_literal_to_json(literal)


def load_frontend_texts(
    frontend_dir: Path,
) -> tuple[list[dict], dict[str, dict], dict[str, dict]]:
    """Load `TEXT_COLLECTIONS` plus `TEXTS_HI` and `VERSES_HI` Hindi localization maps."""
    texts_path = frontend_dir / "src" / "data" / "texts.ts"
    hi_path = frontend_dir / "src" / "data" / "translationsHi.ts"

    collections = _load_ts_export(texts_path, "export const TEXT_COLLECTIONS")
    texts_hi: dict[str, dict] = {}
    verses_hi: dict[str, dict] = {}
    if hi_path.exists():
        texts_hi = _load_ts_export(hi_path, "const TEXTS_HI")
        verses_hi = _load_ts_export(hi_path, "const VERSES_HI")

    return collections, texts_hi, verses_hi


def load_frontend_shlokas(frontend_dir: Path) -> tuple[list[dict], dict[str, dict]]:
    """Load `SHLOKAS_OF_THE_DAY` plus `SHLOKAS_HI` Hindi localization map."""
    guide_path = frontend_dir / "src" / "data" / "guideAndDebates.ts"
    hi_path = frontend_dir / "src" / "data" / "translationsHi.ts"

    shlokas = _load_ts_export(guide_path, "export const SHLOKAS_OF_THE_DAY")
    shlokas_hi: dict[str, dict] = {}
    if hi_path.exists():
        shlokas_hi = _load_ts_export(hi_path, "const SHLOKAS_HI")

    return shlokas, shlokas_hi


def load_frontend_debates(frontend_dir: Path) -> tuple[list[dict], dict[str, dict]]:
    """Load `INITIAL_DEBATE_THREADS` plus `DEBATE_THREADS_HI` Hindi localization map."""
    guide_path = frontend_dir / "src" / "data" / "guideAndDebates.ts"
    hi_path = frontend_dir / "src" / "data" / "translationsHi.ts"

    debates = _load_ts_export(guide_path, "export const INITIAL_DEBATE_THREADS")
    debates_hi: dict[str, dict] = {}
    if hi_path.exists():
        debates_hi = _load_ts_export(hi_path, "const DEBATE_THREADS_HI")

    return debates, debates_hi
