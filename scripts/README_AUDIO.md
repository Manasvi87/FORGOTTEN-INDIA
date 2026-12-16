# Ancient Texts Audio Architecture (Zero Git Bloat, Server-Backed)

How the audio system works:
1. **Top Shloka Speaker (`Listen (Sanskrit)`) & Sanskrit Word Pills:** Play classical **Vāgdhenu** (`cowchant`) recordings stored in **Neon Object Storage** (`audio/shlokas/` and `audio/words/`), served via `GET /api/texts/audio/` and cached in temp disk on Django. (Any newly added word not yet uploaded falls back smoothly to `hi-IN-MadhurNeural` until synced.)
2. **English & Hindi Meanings:** Synthesized live on demand by Django via natural neural voices (`en-IN-NeerjaNeural` for English, `hi-IN-SwaraNeural` for Hindi).

## Automatic GitHub Sync (Every Future Push)
Whenever you push changes under `content/texts/*.yaml` or `*.csv` to `main`, `.github/workflows/sync-shloka-audio.yml` automatically synthesizes any **missing** ślokas and Sanskrit words via `cowchant` and uploads them to Neon Object Storage.

**One-time GitHub Secrets setup** (`Repository -> Settings -> Secrets and variables -> Actions`):
- `NEON_AWS_ACCESS_KEY_ID`
- `NEON_AWS_SECRET_ACCESS_KEY`

## Initial Bulk Upload on Google Colab T4 GPU
Upload [generate_shlokas_colab.ipynb](./generate_shlokas_colab.ipynb) to Google Colab (`File -> Upload notebook`, select **Runtime -> Change runtime type -> T4 GPU**), paste your Neon S3 keys in Cell 3, and run Cells 1–5.

Or manually in Colab:
```bash
!git clone https://github.com/Manasvi87/FORGOTTEN-INDIA.git repo
%cd repo
!pip install -q cowchant pyyaml boto3 imageio-ffmpeg
!pip install -q --force-reinstall torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu130
!pip install -q "numpy<2.5" "filelock<4"
```

```python
import os
os.environ["AWS_ACCESS_KEY_ID"] = "..."
os.environ["AWS_SECRET_ACCESS_KEY"] = "..."
os.environ["AWS_ENDPOINT_URL_S3"] = "https://br-divine-lab-bio28xlg.storage.c-5.ap-southeast-1.aws.neon.tech"
os.environ["AWS_REGION"] = "ap-southeast-1"
```

```bash
!python scripts/generate_sanskrit_audio.py --device cuda --nfe 16 --upload-neon --word-engine cowchant --skip-meanings
```
