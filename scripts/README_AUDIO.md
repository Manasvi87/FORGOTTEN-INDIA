# Ancient Texts Audio Pipeline (Zero Ongoing API Cost)

How the audio system works:
1. **Top Shloka Speaker:** Plays authentic Vāgdhenu Sanskrit chanting (`cowchant` / `hemanth/sanskrit-tts-web`) from `frontend/public/audio/shlokas/`.
2. **Word-by-Word & Bottom Line Meaning Speakers:** Plays warm Indian neural MP3 clips generated via free `edge-tts` (`hi-IN-MadhurNeural` for Sanskrit words, `en-IN-NeerjaNeural` for English meanings, `hi-IN-SwaraNeural` for Hindi meanings), with automatic browser speech fallback only if a brand-new verse hasn't been generated yet.

## Daily Workflow After Appending New Shlokas
Whenever you append new verses to `content/texts/*.yaml` (or CSV):

```bash
# Preview how many NEW verses, words, and EN/HI meaning clips are missing
python scripts/generate_sanskrit_audio.py --dry-run

# Fast Windows run for ALL new Sanskrit words + English & Hindi meanings (only needs edge-tts + pyyaml, ~2 MB!)
pip install edge-tts pyyaml
python scripts/generate_sanskrit_audio.py --shloka-engine skip --word-engine edge

# Full shloka chanting generation (recommended on Google Colab T4 GPU with cowchant + ffmpeg)
pip install cowchant edge-tts pyyaml
python scripts/generate_sanskrit_audio.py --device cuda
```

- Already-generated clips are skipped automatically by content hash (`sha1[:12]`), so daily appends only generate the newly added verses and new unique words.
- Generated files stay tiny (~25 KB per shloka MP3, ~10–18 KB per EN/HI meaning MP3).
