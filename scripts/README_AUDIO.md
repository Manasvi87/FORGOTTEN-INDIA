# Ancient Texts Audio Architecture (Zero Git Bloat, Server-Backed)

How the audio system works:
1. **Top Shloka Speaker (`Listen (Sanskrit)`):** Plays classical Chandas-aware **Vāgdhenu** chanting (`cowchant`) served through `GET /api/texts/audio/?kind=shloka` from **Neon Object Storage** (`audio` bucket, `public_read`, proxied via `/audio-cdn/` on Vercel and cached in temp disk on Django).
2. **Word-by-Word & Bottom Line Meaning Speakers:** Synthesized live on demand by Django via free neural **`edge-tts`** (`hi-IN-MadhurNeural` for isolated Sanskrit words, `en-IN-NeerjaNeural` for English meanings, `hi-IN-SwaraNeural` for Hindi meanings) and cached on disk.

## Automatic GitHub Sync (Zero Manual Work After Initial Bulk Run)
Whenever you push changes under `content/texts/*.yaml` or `content/texts/*.csv` to `main`, `.github/workflows/sync-shloka-audio.yml` automatically synthesizes any **missing** shlokas and uploads them to Neon Object Storage.

**One-time GitHub Secrets setup** (`Repository -> Settings -> Secrets and variables -> Actions`):
- `NEON_AWS_ACCESS_KEY_ID`
- `NEON_AWS_SECRET_ACCESS_KEY`

*(Run `neon env pull` once locally to copy `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` from `.env.local`.)*

## Initial Bulk Upload on Google Colab T4 GPU (Recommended for 300+ Verses)
Before relying on automatic daily GitHub sync, run the first large batch once on a free Google Colab T4 GPU:

```bash
!git clone https://github.com/Manasvi87/FORGOTTEN-INDIA.git repo
%cd repo
!pip install cowchant pyyaml boto3 imageio-ffmpeg
```

```python
import os
os.environ["AWS_ACCESS_KEY_ID"] = "..."
os.environ["AWS_SECRET_ACCESS_KEY"] = "..."
os.environ["AWS_ENDPOINT_URL_S3"] = "https://br-divine-lab-bio28xlg.storage.c-5.ap-southeast-1.aws.neon.tech"
os.environ["AWS_REGION"] = "ap-southeast-1"
```

```bash
!python scripts/generate_sanskrit_audio.py --device cuda --upload-neon --word-engine skip --skip-meanings
```
