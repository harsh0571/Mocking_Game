# Python Offline Story Factory (Phase 2)

This directory is reserved for the Phase 2 Python offline story generation worker.

Planned responsibilities:
- Generate daily Foldback story JSON via Azure AI Foundry (`gpt-5.4-mini`)
- Synthesize cynical narrator audio via Azure Speech SDK (`en-US-Ava:DragonHDLatestNeural`)
- Render 1280x768 scene illustrations via Azure `FLUX.2-flex`
- Upload media bundles to Supabase Storage and enqueue/publish rows in `public.stories` and `public.generation_jobs`
