# Python Offline Story Factory (Phase 2)

Generates a complete **6-scene + 4-ending Foldback Story** from a 1-line premise:
- **Script JSON:** `AzureOpenAI` (`gpt-5.4-mini`) with strict Pydantic Structured Outputs (`response_format`)
- **10 Style-Locked Images:** Azure `FLUX.2-flex` (`1280×768` strictly, compressed WebP quality `82` via Pillow) — 6 scene images + 4 ending cards
- **34 Narrator Clips:** Azure Speech SDK (`SpeechConfig(subscription=AZURE_SPEECH_KEY, endpoint=AZURE_SPEECH_ENDPOINT)` — no `region` param) using `en-US-Ava:DragonHDLatestNeural`, SSML `<break time="250ms"/>` pauses, `Audio16Khz64KBitRateMonoMp3` — 6 narrations + 24 choice/timeout roasts + 4 endings
- **Upload & DB Insert:** Uploads under `{story_slug}/` in Supabase Storage bucket **`story-assets`**, inserts story with `status = 'DRAFT'`, updates `generation_jobs` with `status = 'COMPLETED'`, with exponential backoff retries (max 3).

## Install Dependencies

```bash
python -m venv factory/.venv
factory\.venv\Scripts\Activate.ps1
pip install -r factory/requirements.txt
```

## Run CLI Story Generation (from repo root)

```bash
# Dry-run test (no Azure billing, writes locally to factory/output/<slug>/)
python factory/pipeline.py --premise "Survive a haunted IKEA" --dry-run --skip-upload

# Full production run (Azure + Supabase Storage + DRAFT insert)
python factory/pipeline.py --premise "Survive a haunted IKEA"
```

## Run FastAPI Server for Admin Studio (`/admin`)

```bash
uvicorn factory.server:app --host 0.0.0.0 --port 8000 --reload
```
