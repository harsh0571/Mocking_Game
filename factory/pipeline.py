"""Main CLI runner for the Phase 2 Offline Story Factory.

Usage (works from repo root OR inside /factory):
    python factory/pipeline.py --premise "Survive a haunted IKEA"
    python factory/pipeline.py --premise "Survive a haunted IKEA" --dry-run --skip-upload
"""

from __future__ import annotations

import argparse
import asyncio
import datetime as dt
import logging
import sys
from pathlib import Path
from typing import Callable, Optional
from uuid import uuid4

# Ensure sibling imports work when invoked as `python factory/pipeline.py` from repo root
FACTORY_DIR = Path(__file__).resolve().parent
if str(FACTORY_DIR) not in sys.path:
    sys.path.insert(0, str(FACTORY_DIR))

from compiler import PERSONA_DISPLAY, compile_story
from config import FactoryConfig, load_config
from media_gen import generate_all_media
from schemas import (
    BrutalityTier,
    CompiledStoryBundle,
    FoldbackStoryManifest,
    HydratedAutopsyProfile,
    HydratedChoice,
    HydratedFlawDiagnosis,
    HydratedScene,
    HydratedTimeoutOutcome,
    NarratorPersona,
    SabotageConfig,
    SceneVisualTheme,
)
from uploader import SupabaseUploader, write_local_bundle

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("factory.pipeline")

ProgressCallback = Callable[[str], None]

FLAW_TO_ARCHETYPE = {
    "cowardly": "coward",
    "reckless": "martyr",
    "chaotic": "chaos",
    "paralyzed": "coward",
}

FLAW_TO_TRAITS = {
    "cowardly": {"survival": 20, "morality": -15, "panic": 10},
    "reckless": {"survival": -5, "ego": 15, "panic": 10},
    "chaotic": {"delusion": 20, "ego": 10, "morality": -15},
    "paralyzed": {"panic": 25, "survival": -10, "delusion": 10},
}

SCENE_THEMES = [
    ("#0B0D12", "#241219", "#0B0D12", "#E11D48", "vault"),
    ("#0B0D12", "#1C1626", "#0B0D12", "#F59E0B", "elevator"),
    ("#0B0D12", "#101A28", "#0B0D12", "#38BDF8", "livestream"),
]


def hydrate_manifest(
    story_id: str,
    bundle: CompiledStoryBundle,
    image_urls: dict[str, str],
    audio_urls: dict[str, str],
    voice_name: str,
    source: str = "supabase",
    episode_number: int = 1,
) -> FoldbackStoryManifest:
    """Inject all 10 image URLs + 34 audio URLs into the GameStage-compatible manifest."""
    hydrated_scenes: list[HydratedScene] = []
    total = len(bundle.scenes)

    for idx, scene in enumerate(bundle.scenes, start=1):
        next_id = f"scene-{idx + 1}" if idx < total else None
        narration_url = audio_urls.get(f"{scene.id}-narration")
        g_from, g_via, g_to, accent, motif = SCENE_THEMES[(idx - 1) % len(SCENE_THEMES)]

        hydrated_choices: list[HydratedChoice] = []
        for choice in scene.choices:
            archetype = FLAW_TO_ARCHETYPE.get(choice.flaw_tag, "chaos")
            hydrated_choices.append(
                HydratedChoice(
                    id=choice.id,
                    label=choice.label,
                    subtext=choice.subtext,
                    archetype=archetype,  # type: ignore[arg-type]
                    flaw=choice.flaw_tag,
                    flaw_tag=choice.flaw_tag,
                    sfx=choice.sfx,
                    flaw_delta={choice.flaw_tag: 25},
                    sabotage=SabotageConfig(type="none"),
                    traits=FLAW_TO_TRAITS.get(choice.flaw_tag, {}),
                    roastTitle=choice.roast_title,
                    roastResponse=choice.roast_text,
                    roast_setup=choice.roast_setup or None,
                    roast_punchline=choice.roast_punchline or None,
                    vocal_delivery=choice.vocal_delivery,
                    consequenceSnippet=choice.consequence_snippet,
                    roastAudioUrl=audio_urls.get(f"{scene.id}-{choice.id}"),
                    voiceEmotion=choice.voice_emotion,
                    crowdSeedCount=choice.crowd_seed_count,
                    nextSceneId=next_id,
                )
            )

        timeout = scene.timeout_outcome
        hydrated_timeout = HydratedTimeoutOutcome(
            id="HIDDEN_TIMEOUT",
            fallbackChoiceId=scene.choices[0].id,
            flaw="paralyzed",
            flaw_tag="paralyzed",
            sfx="exasperated_sigh",
            flaw_delta={"paralyzed": 35},
            crowdSeedCount=timeout.crowd_seed_count,
            roastTitle=timeout.roast_title,
            roastResponse=timeout.roast_text,
            roast_setup=timeout.roast_setup or None,
            roast_punchline=timeout.roast_punchline or None,
            vocal_delivery=timeout.vocal_delivery,
            consequenceSnippet=timeout.consequence_snippet,
            traits=FLAW_TO_TRAITS["paralyzed"],
            roastAudioUrl=audio_urls.get(f"{scene.id}-HIDDEN_TIMEOUT"),
            voiceEmotion=timeout.voice_emotion,
        )

        hydrated_scenes.append(
            HydratedScene(
                id=scene.id,
                sceneNumber=scene.scene_number,
                title=scene.title,
                location=scene.location,
                timestampLabel=scene.timestamp_label,
                narratorMood=scene.narrator_mood,
                imageUrl=image_urls.get(scene.id),
                audioUrl=narration_url,
                narration_audio_url=narration_url,
                options_audio_url=audio_urls.get(f"{scene.id}-options"),
                voiceEmotion=scene.voice_emotion or scene.narrator_mood,
                visualTheme=SceneVisualTheme(
                    gradientFrom=g_from,
                    gradientVia=g_via,
                    gradientTo=g_to,
                    accentHex=accent,
                    svgMotif=motif,  # type: ignore[arg-type]
                    captionTag=f"SCENE 0{idx} · {scene.location.upper()[:24]}",
                ),
                narration=[scene.narration_text],
                prompt=scene.prompt,
                timerSeconds=scene.timer_seconds,
                timer_seconds=scene.timer_seconds,
                ui_sabotage=scene.ui_sabotage,
                fake_edit_label=scene.fake_edit_label,
                shrink_timer_banner=scene.shrink_timer_banner,
                heckle_toast=scene.heckle_toast,
                choices=hydrated_choices,
                timeoutOutcome=hydrated_timeout,
            )
        )

    ending_images = {
        k.removeprefix("ending-"): url
        for k, url in image_urls.items()
        if k.startswith("ending-")
    }

    flaw_diagnoses = {
        e.flaw_tag: HydratedFlawDiagnosis(
            flaw=e.flaw_tag,
            diagnosisCode=e.diagnosis_code,
            diagnosisTitle=e.diagnosis_title,
            subtitle=e.subtitle,
            clinicalSummary=e.clinical_summary,
            fatalFlaw=e.fatal_flaw,
            prescription=e.prescription,
            roastQuote=e.roast_quote,
            accentColor=e.accent_color,
            ending_image_url=ending_images.get(e.flaw_tag),
            verdict_audio_url=audio_urls.get(f"ending-{e.flaw_tag}"),
        )
        for e in bundle.endings
    }

    # Populate legacy archetype map for full backward compatibility
    def _from_flaw(flaw: str, arch: str) -> HydratedAutopsyProfile:
        d = flaw_diagnoses[flaw]
        return HydratedAutopsyProfile(
            archetype=arch,  # type: ignore[arg-type]
            diagnosisCode=d.diagnosisCode,
            diagnosisTitle=d.diagnosisTitle,
            subtitle=d.subtitle,
            clinicalSummary=d.clinicalSummary,
            fatalFlaw=d.fatalFlaw,
            prescription=d.prescription,
            roastQuote=d.roastQuote,
            accentColor=d.accentColor,
        )

    autopsy_profiles = {
        "coward": _from_flaw("cowardly", "coward"),
        "martyr": _from_flaw("reckless", "martyr"),
        "chaos": _from_flaw("chaotic", "chaos"),
        "narcissist": _from_flaw("chaotic", "narcissist"),
        "schemer": _from_flaw("cowardly", "schemer"),
    }

    return FoldbackStoryManifest(
        id=story_id,
        slug=bundle.slug,
        episodeNumber=episode_number,
        title=bundle.title,
        tagline=bundle.tagline,
        synopsis=bundle.premise,
        intro_context=bundle.intro_context or bundle.premise,
        intro_audio_url=audio_urls.get("intro"),
        brutality_tier=bundle.brutality_tier or "18_RAW",
        voiceLabel="16+ SHARP" if bundle.brutality_tier == "16_SHARP" else "18+ RAW",
        narrator_persona_id=bundle.narrator_persona_id or "GTA_UNHINGED",
        personaLabel=PERSONA_DISPLAY.get(
            bundle.narrator_persona_id or "GTA_UNHINGED",
            ("GTA Unhinged", "GTA UNHINGED"),
        )[1],
        publishDate=dt.date.today().isoformat(),
        status="DRAFT",
        difficulty=bundle.difficulty,
        estimatedSeconds=bundle.estimated_seconds,
        narratorPersona=bundle.narrator_persona,
        narratorVoice=voice_name,
        contentWarning=bundle.content_warning,
        coverImageUrl=image_urls.get("scene-1"),
        entrySceneId="scene-1",
        scenes=hydrated_scenes,
        autopsyProfiles=autopsy_profiles,
        flawDiagnoses=flaw_diagnoses,
        endingImages=ending_images,
        source="supabase" if source == "supabase" else "mock",
    )


async def run_pipeline(
    premise: str,
    *,
    brutality_tier: BrutalityTier = "18_RAW",
    narrator_persona: NarratorPersona = "GTA_UNHINGED",
    config: Optional[FactoryConfig] = None,
    job_id: Optional[str] = None,
    dry_run: bool = False,
    skip_upload: bool = False,
    image_concurrency: int = 1,
    audio_concurrency: int = 3,
    create_job_row: bool = True,
    on_progress: Optional[ProgressCallback] = None,
) -> dict[str, object]:
    cfg = config or load_config()
    uploader = SupabaseUploader(cfg)
    active_job_id = job_id or str(uuid4())
    total_cost = 0.0

    def notify(stage: str) -> None:
        logger.info(stage)
        if on_progress:
            on_progress(stage)

    if create_job_row and not skip_upload and cfg.has_supabase:
        await asyncio.to_thread(uploader.create_job, premise, active_job_id)

    try:
        notify(
            f"[1/4] Compiling 6 scenes + 4 endings via gpt-5.4-mini [tier={brutality_tier} persona={narrator_persona}]..."
        )
        bundle, compile_cost = await asyncio.to_thread(
            compile_story,
            premise,
            cfg,
            brutality_tier=brutality_tier,
            narrator_persona=narrator_persona,
            dry_run=dry_run,
        )
        total_cost += compile_cost

        notify(
            f"[2/4] Synthesizing 10 WebP images (1280x768) & 41 Dragon HD MP3 clips (64kbps) [effective_tier={bundle.brutality_tier or brutality_tier}]..."
        )
        media = await generate_all_media(
            bundle,
            cfg,
            dry_run=dry_run,
            image_concurrency=image_concurrency,
            audio_concurrency=audio_concurrency,
        )
        total_cost = round(total_cost + media.cost_usd, 4)

        story_id = str(uuid4())

        if skip_upload or not cfg.has_supabase:
            if not skip_upload:
                logger.warning("Supabase not configured; saving assets locally.")
            notify("[3/4] Writing assets & manifest locally (--skip-upload)...")
            image_urls = {k: f"./{p}" for k, p in media.image_paths.items()}
            audio_urls = {k: f"./{p}" for k, p in media.audio_paths.items()}
            manifest = hydrate_manifest(
                story_id,
                bundle,
                image_urls,
                audio_urls,
                cfg.azure_speech_voice,
                source="mock",
            )
            out_dir = write_local_bundle(
                bundle.slug,
                media,
                manifest,
                FACTORY_DIR / "output",
            )
            notify(f"[4/4] COMPLETED (local bundle): {out_dir}")
            return {
                "job_id": active_job_id,
                "story_id": story_id,
                "slug": bundle.slug,
                "title": bundle.title,
                "brutality_tier": bundle.brutality_tier or brutality_tier,
                "persona": bundle.narrator_persona_id or narrator_persona,
                "status": "COMPLETED",
                "saved_to": "local",
                "image_count": len(media.images),
                "audio_count": len(media.audio),
                "cost_usd": total_cost,
                "local_dir": str(out_dir),
            }

        notify(f"[3/4] Uploading assets to Supabase Storage 'story-assets/{bundle.slug}/'...")
        image_urls, audio_urls = await asyncio.to_thread(
            uploader.upload_media, bundle.slug, media
        )
        next_ep = await asyncio.to_thread(uploader.get_next_episode_number)

        manifest = hydrate_manifest(
            story_id,
            bundle,
            image_urls,
            audio_urls,
            cfg.azure_speech_voice,
            source="supabase",
            episode_number=next_ep,
        )

        notify("[4/4] Inserting DRAFT story into public.stories & marking job COMPLETED...")
        persisted_story_id = await asyncio.to_thread(uploader.insert_draft_story, manifest)
        await asyncio.to_thread(
            uploader.update_job,
            active_job_id,
            status="COMPLETED",
            story_id=persisted_story_id,
            cost_usd=total_cost,
        )

        return {
            "job_id": active_job_id,
            "story_id": persisted_story_id,
            "slug": bundle.slug,
            "title": bundle.title,
            "brutality_tier": bundle.brutality_tier or brutality_tier,
            "persona": bundle.narrator_persona_id or narrator_persona,
            "status": "COMPLETED",
            "saved_to": "supabase",
            "image_count": len(image_urls),
            "audio_count": len(audio_urls),
            "cost_usd": total_cost,
        }
    except Exception as exc:
        logger.exception("Story Factory pipeline failed for premise %r", premise)
        if not skip_upload and cfg.has_supabase:
            uploader.update_job(
                active_job_id,
                status="FAILED",
                error_log=str(exc),
                cost_usd=total_cost,
            )
        raise


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="AUTOPSY Offline Story Factory — 6 scenes + 4 endings + 10 WebP + 34 MP3."
    )
    parser.add_argument("--premise", required=True, help='1-line story premise')
    parser.add_argument(
        "--brutality-tier",
        "--brutality",
        dest="brutality_tier",
        choices=["16_SHARP", "18_RAW"],
        default="18_RAW",
        help="Roast brutality preset: 16_SHARP (PG-13 sharp) or 18_RAW (R-rated ruthless).",
    )
    parser.add_argument(
        "--persona",
        choices=["GTA_UNHINGED", "LAMAR_PILEON", "VEEP_CYNICAL", "GLADOS_DEADPAN"],
        default="GTA_UNHINGED",
        help="Narrator comedy persona (GTA_UNHINGED, LAMAR_PILEON, VEEP_CYNICAL, GLADOS_DEADPAN).",
    )
    parser.add_argument("--job-id", default=None, help="Optional generation_jobs UUID")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Skip Azure calls and generate dark-noir placeholder assets locally.",
    )
    parser.add_argument(
        "--skip-upload",
        action="store_true",
        help="Save assets + manifest.json under factory/output/<slug>/ instead of Supabase.",
    )
    parser.add_argument("--image-concurrency", type=int, default=1)
    parser.add_argument("--audio-concurrency", type=int, default=3)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    result = asyncio.run(
        run_pipeline(
            args.premise,
            brutality_tier=args.brutality_tier,
            narrator_persona=args.persona,
            job_id=args.job_id,
            dry_run=args.dry_run,
            skip_upload=args.skip_upload,
            image_concurrency=args.image_concurrency,
            audio_concurrency=args.audio_concurrency,
        )
    )
    logger.info("PIPELINE COMPLETED: %s", result)


if __name__ == "__main__":
    main()
