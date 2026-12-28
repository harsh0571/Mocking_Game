"""Async parallel media synthesis: 10 FLUX.2-flex WebP images (1280x768) + 34 Dragon HD MP3s."""

from __future__ import annotations

import asyncio
import base64
import io
import logging
import re
import xml.sax.saxutils as saxutils
from dataclasses import dataclass
from typing import Tuple

import httpx
from PIL import Image, ImageDraw

from config import (
    COST_FLUX_IMAGE_EACH,
    COST_TTS_PER_1M_CHARS,
    FLAW_ROAST_EMOTION,
    IMAGE_FORMAT,
    IMAGE_HEIGHT,
    IMAGE_WEBP_QUALITY,
    IMAGE_WIDTH,
    MOOD_DRAGON_HD_STYLE,
    MOOD_PROSODY,
    VISUAL_STYLE_PREFIX,
    FactoryConfig,
)
from schemas import CompiledStoryBundle

logger = logging.getLogger("factory.media_gen")


@dataclass(frozen=True)
class ImageTask:
    key: str       # "scene-1".."scene-6", "ending-cowardly".."ending-paralyzed"
    filename: str  # "scene-1.webp", "ending-cowardly.webp"
    prompt: str


@dataclass(frozen=True)
class AudioTask:
    key: str       # "scene-1-narration", "scene-1-options", "scene-1-s1-a", "scene-1-HIDDEN_TIMEOUT", "ending-cowardly"
    filename: str  # "scene-1-narration.mp3", etc.
    text: str
    mood: str = "smug"
    emotion: str = "amused"


@dataclass
class GeneratedMedia:
    images: dict[str, bytes]     # 10 items (6 scenes + 4 endings)
    audio: dict[str, bytes]      # 40 items (6 narrations + 6 options + 24 roasts/timeouts + 4 endings)
    image_paths: dict[str, str]
    audio_paths: dict[str, str]
    cost_usd: float


def build_image_tasks(bundle: CompiledStoryBundle) -> list[ImageTask]:
    """Exactly 10 images: 6 scene images + 4 ending cards."""
    tasks: list[ImageTask] = []

    for scene in bundle.scenes:
        tasks.append(
            ImageTask(
                key=scene.id,
                filename=f"{scene.id}.webp",
                prompt=f"{VISUAL_STYLE_PREFIX}{scene.image_prompt}",
            )
        )

    for ending in bundle.endings:
        key = f"ending-{ending.flaw_tag}"
        tasks.append(
            ImageTask(
                key=key,
                filename=f"{key}.webp",
                prompt=f"{VISUAL_STYLE_PREFIX}{ending.image_prompt}",
            )
        )

    return tasks


def _build_options_script(prompt: str, choices: list) -> str:
    """Build a crisp, game-show-paced spoken script reading the prompt and all three options."""
    letters = ("A", "B", "C")
    spoken_choices = " ".join(
        f"Option {letters[idx]}: {choice.label.rstrip('.!?')}."
        for idx, choice in enumerate(choices[:3])
    )
    clean_prompt = prompt.strip()
    if clean_prompt and clean_prompt[-1] not in ".!?":
        clean_prompt += "?"
    return f"{clean_prompt} {spoken_choices} Pick fast!"


def build_audio_tasks(bundle: CompiledStoryBundle) -> list[AudioTask]:
    """Exactly 40 clips: 6 narrations + 6 options reads + 24 choice/timeout roasts + 4 endings."""
    tasks: list[AudioTask] = []

    for scene in bundle.scenes:
        narration_emotion = scene.voice_emotion or scene.narrator_mood
        tasks.append(
            AudioTask(
                key=f"{scene.id}-narration",
                filename=f"{scene.id}-narration.mp3",
                text=scene.narration_text,
                mood=scene.narrator_mood,
                emotion=narration_emotion,
            )
        )
        tasks.append(
            AudioTask(
                key=f"{scene.id}-options",
                filename=f"{scene.id}-options.mp3",
                text=_build_options_script(scene.prompt, scene.choices),
                mood="urgent",
                emotion="urgent",
            )
        )
        for choice in scene.choices:
            roast_emotion = choice.voice_emotion or FLAW_ROAST_EMOTION.get(
                choice.flaw_tag, "amused"
            )
            tasks.append(
                AudioTask(
                    key=f"{scene.id}-{choice.id}",
                    filename=f"{scene.id}-{choice.id}.mp3",
                    text=choice.roast_text,
                    mood=roast_emotion,
                    emotion=roast_emotion,
                )
            )
        timeout_emotion = scene.timeout_outcome.voice_emotion or "annoyed"
        tasks.append(
            AudioTask(
                key=f"{scene.id}-HIDDEN_TIMEOUT",
                filename=f"{scene.id}-HIDDEN_TIMEOUT.mp3",
                text=scene.timeout_outcome.roast_text,
                mood="disappointed",
                emotion=timeout_emotion,
            )
        )

    for ending in bundle.endings:
        ending_emotion = ending.voice_emotion or "confident"
        tasks.append(
            AudioTask(
                key=f"ending-{ending.flaw_tag}",
                filename=f"ending-{ending.flaw_tag}.mp3",
                text=f"{ending.diagnosis_title}. {ending.roast_quote} {ending.clinical_summary}",
                mood="clinical",
                emotion=ending_emotion,
            )
        )

    return tasks


def _to_optimized_webp(raw_bytes: bytes) -> bytes:
    """Lock resolution strictly to 1280x768 (< 1 MP) and compress to WebP quality 82."""
    with Image.open(io.BytesIO(raw_bytes)) as img:
        rgb = img.convert("RGB")
        if rgb.size != (IMAGE_WIDTH, IMAGE_HEIGHT):
            rgb = rgb.resize((IMAGE_WIDTH, IMAGE_HEIGHT), Image.Resampling.LANCZOS)
        out = io.BytesIO()
        rgb.save(out, format=IMAGE_FORMAT, quality=IMAGE_WEBP_QUALITY, method=6)
        return out.getvalue()


def _make_placeholder_webp(key: str) -> bytes:
    """Dark-comedy noir placeholder WebP (1280x768) for --dry-run testing."""
    img = Image.new("RGB", (IMAGE_WIDTH, IMAGE_HEIGHT), color=(11, 13, 18))
    draw = ImageDraw.Draw(img)
    accent = (225, 29, 72) if "ending" in key else (245, 158, 11)
    draw.rectangle([(36, 36), (IMAGE_WIDTH - 36, IMAGE_HEIGHT - 36)], outline=accent, width=3)
    draw.ellipse(
        [
            (IMAGE_WIDTH // 2 - 150, IMAGE_HEIGHT // 2 - 150),
            (IMAGE_WIDTH // 2 + 150, IMAGE_HEIGHT // 2 + 150),
        ],
        outline=accent,
        width=2,
    )
    draw.line([(0, IMAGE_HEIGHT // 2), (IMAGE_WIDTH, IMAGE_HEIGHT // 2)], fill=(39, 39, 42), width=1)
    draw.line([(IMAGE_WIDTH // 2, 0), (IMAGE_WIDTH // 2, IMAGE_HEIGHT)], fill=(39, 39, 42), width=1)
    out = io.BytesIO()
    img.save(out, format=IMAGE_FORMAT, quality=IMAGE_WEBP_QUALITY)
    return out.getvalue()


def _make_silent_mp3_stub() -> bytes:
    """Tiny valid MP3 frame stub used solely in --dry-run mode."""
    return b"\xff\xfb\x90\xc4" + b"\x00" * 413


_RISKY_PROMPT_WORDS = re.compile(
    r"\b(blood|bloody|gore|gory|corpse|dead|death|dying|kill|killing|murder|suicide|"
    r"self-harm|weapon|gun|rifle|pistol|knife|blade|stab|shoot|shot|explosion|"
    r"explode|blast|debris|shattered|crushed|broken\s+body|screaming\s+in\s+terror|"
    r"falling\s+to\s+(his|her|their)\s+death|no\s+parachute|impact|wreckage|violent)\b",
    re.IGNORECASE,
)


def _sanitize_image_prompt(prompt: str, fallback_key: str) -> str:
    """Soften risky terms so Azure FLUX safety filters allow stylized comedic scenes."""
    cleaned = _RISKY_PROMPT_WORDS.sub("dramatic", prompt)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) < 20:
        cleaned = (
            f"Stylized PG-13 comic illustration for {fallback_key}, "
            "colorful editorial graphic novel scene, dramatic spotlight, comedic tension."
        )
    return (
        f"{cleaned} "
        "Keep strictly PG-13, whimsical, non-violent, cartoon adventure tone."
    )


def _build_flux_url(config: FactoryConfig) -> tuple[str, bool]:
    """Return (url, is_bfl_route) supporting both Foundry BFL FLUX.2-flex and OpenAI routes."""
    import urllib.parse

    endpoint = config.azure_flux_endpoint.rstrip("/")
    if "/providers/blackforestlabs/" in endpoint:
        if "api-version=" not in endpoint:
            return f"{endpoint}?api-version=preview", True
        return endpoint, True
    if "/images/generations" in endpoint:
        return endpoint, False

    parsed = urllib.parse.urlparse(endpoint)
    if "services.ai.azure.com" in parsed.netloc:
        origin = f"{parsed.scheme}://{parsed.netloc}"
        model_slug = config.azure_flux_deployment.lower().replace(".", "-")
        return f"{origin}/providers/blackforestlabs/v1/{model_slug}?api-version=preview", True

    return (
        f"{endpoint}/openai/deployments/{config.azure_flux_deployment}"
        "/images/generations?api-version=2025-04-01-preview",
        False,
    )


async def _generate_single_image(
    client: httpx.AsyncClient,
    sem: asyncio.Semaphore,
    task: ImageTask,
    config: FactoryConfig,
    dry_run: bool,
    max_retries: int = 6,
) -> Tuple[str, bytes, str]:
    async with sem:
        if dry_run or not config.has_flux:
            webp = await asyncio.to_thread(_make_placeholder_webp, task.key)
            return task.key, webp, task.filename

        url, is_bfl = _build_flux_url(config)
        headers = {
            "api-key": config.azure_flux_api_key,
            "Content-Type": "application/json",
        }
        if not is_bfl:
            headers["Authorization"] = f"Bearer {config.azure_flux_api_key}"

        payload: dict[str, object] = {
            "model": config.azure_flux_deployment,
            "prompt": task.prompt,
            "n": 1,
            "output_format": "png",
        }
        if is_bfl:
            payload["width"] = IMAGE_WIDTH
            payload["height"] = IMAGE_HEIGHT
        else:
            payload["size"] = f"{IMAGE_WIDTH}x{IMAGE_HEIGHT}"

        current_prompt = task.prompt
        last_err: Exception | None = None
        for attempt in range(1, max_retries + 1):
            retry_wait: float | None = None
            try:
                payload["prompt"] = current_prompt
                resp = await client.post(url, headers=headers, json=payload)
                if resp.status_code == 429:
                    raw_retry = resp.headers.get("Retry-After")
                    try:
                        header_wait = float(raw_retry) if raw_retry else 0.0
                    except ValueError:
                        header_wait = 0.0
                    fallback_wait = min(60.0, 10.0 * attempt)
                    retry_wait = min(90.0, max(header_wait, fallback_wait) + 1.5)
                    raise RuntimeError(f"429 rate limited (waiting {retry_wait:.1f}s)")
                if resp.status_code == 400:
                    detail = resp.text.strip().replace("\n", " ")[:360]
                    is_moderation = any(
                        tok in detail.lower()
                        for tok in ("moderat", "safety", "content", "filter", "policy")
                    )
                    if is_moderation and attempt == 1:
                        current_prompt = _sanitize_image_prompt(task.prompt, task.key)
                        logger.warning(
                            "Image %s triggered FLUX safety filter (%s); retrying with sanitized prompt.",
                            task.key,
                            detail,
                        )
                        await asyncio.sleep(1.5)
                        continue
                    if is_moderation and attempt == 2:
                        current_prompt = (
                            f"{VISUAL_STYLE_PREFIX}"
                            f"Wide shot of a funny cartoon adventure moment ({task.key}), "
                            "expressive surprised character, dramatic lighting, clouds and bright sky, "
                            "strictly PG-13, whimsical, non-violent."
                        )
                        logger.warning(
                            "Image %s triggered safety filter again; retrying with safe fallback scene.",
                            task.key,
                        )
                        await asyncio.sleep(1.5)
                        continue
                    raise RuntimeError(f"400 Bad Request from FLUX: {detail}")
                if resp.status_code >= 400:
                    detail = resp.text.strip().replace("\n", " ")[:360]
                    raise RuntimeError(f"HTTP {resp.status_code} from FLUX: {detail}")
                body = resp.json()
                data_list = body.get("data") or []
                if not data_list:
                    raise ValueError(f"Empty FLUX data array: {body.get('error') or list(body.keys())}")
                item = data_list[0]

                if item.get("b64_json"):
                    raw = base64.b64decode(item["b64_json"])
                elif item.get("url"):
                    dl = await client.get(item["url"])
                    dl.raise_for_status()
                    raw = dl.content
                else:
                    raise ValueError(f"Unexpected FLUX response keys: {list(item.keys())}")

                webp = await asyncio.to_thread(_to_optimized_webp, raw)
                logger.info("Generated %s (%dx%d, %d KB WebP)", task.filename, IMAGE_WIDTH, IMAGE_HEIGHT, len(webp) // 1024)
                # Polite pacing gap to stay comfortably below Foundry per-minute rate limits
                await asyncio.sleep(1.5)
                return task.key, webp, task.filename
            except Exception as exc:
                last_err = exc
                # Don't waste retries on non-moderation 400 errors
                if "400 Bad Request from FLUX" in str(exc):
                    break
                if attempt < max_retries:
                    backoff = retry_wait if retry_wait is not None else min(30.0, float(2**attempt))
                    logger.warning(
                        "Image %s attempt %d/%d failed: %s (retrying in %.1fs)",
                        task.key,
                        attempt,
                        max_retries,
                        exc,
                        backoff,
                    )
                    await asyncio.sleep(backoff)

        raise RuntimeError(f"FLUX image generation failed for {task.key}: {last_err}")


def _voice_supports_express_as(voice: str) -> bool:
    """Dragon HD Omni supports explicit <mstts:express-as>; DragonHDLatestNeural does not."""
    lowered = voice.lower()
    if "dragonhdomni" in lowered:
        return True
    if "dragonhd" in lowered:
        return False
    return True


def _build_ssml(
    text: str,
    voice: str,
    mood: str,
    emotion: str | None = None,
    *,
    allow_express_as: bool | None = None,
) -> str:
    """Build expressive Azure Speech Dragon HD SSML with emotions, temperature & comedic pauses."""
    style_key = (emotion or mood or "smug").lower()
    rate, pitch = MOOD_PROSODY.get(style_key) or MOOD_PROSODY.get(mood, ("+0%", "-2%"))
    style, style_degree, temperature = MOOD_DRAGON_HD_STYLE.get(
        style_key,
        MOOD_DRAGON_HD_STYLE.get(mood, ("amused", "1.2", "0.78")),
    )

    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    escaped_parts = [saxutils.escape(p) for p in parts]
    # Punchy, heated angry-friend rant pacing
    if style_key == "urgent":
        spoken_body = ' <break time="100ms"/> '.join(escaped_parts)
    elif len(escaped_parts) >= 2:
        setup = ' <break time="120ms"/> '.join(escaped_parts[:-1])
        spoken_body = f'{setup} <break time="180ms"/> {escaped_parts[-1]}'
    else:
        spoken_body = escaped_parts[0] if escaped_parts else ""

    use_express_as = (
        _voice_supports_express_as(voice) if allow_express_as is None else allow_express_as
    )
    is_dragon_hd = "dragonhd" in voice.lower()
    voice_params = f' parameters="temperature={temperature}"' if is_dragon_hd else ""

    inner = f'<prosody rate="{rate}" pitch="{pitch}">{spoken_body}</prosody>'
    if use_express_as:
        inner = (
            f'<mstts:express-as style="{saxutils.escape(style)}" styledegree="{style_degree}">'
            f"{inner}</mstts:express-as>"
        )

    return (
        f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" '
        f'xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US">'
        f'<voice name="{saxutils.escape(voice)}"{voice_params}>'
        f"{inner}"
        f"</voice></speak>"
    )


def _synthesize_speech_sync(task: AudioTask, config: FactoryConfig) -> bytes:
    """Azure Speech SDK using subscription + endpoint ONLY (no region parameter)."""
    import azure.cognitiveservices.speech as speechsdk

    speech_config = speechsdk.SpeechConfig(
        subscription=config.azure_speech_key,
        endpoint=config.azure_speech_endpoint,
    )
    speech_config.speech_synthesis_voice_name = config.azure_speech_voice
    speech_config.set_speech_synthesis_output_format(
        speechsdk.SpeechSynthesisOutputFormat.Audio16Khz64KBitRateMonoMp3
    )

    synthesizer = speechsdk.SpeechSynthesizer(
        speech_config=speech_config,
        audio_config=None,
    )
    use_express = _voice_supports_express_as(config.azure_speech_voice)
    ssml = _build_ssml(
        task.text,
        config.azure_speech_voice,
        task.mood,
        task.emotion,
        allow_express_as=use_express,
    )
    result = synthesizer.speak_ssml_async(ssml).get()

    if result.reason == speechsdk.ResultReason.SynthesizingAudioCompleted:
        return bytes(result.audio_data)

    # Graceful fallback if the configured voice rejects explicit <mstts:express-as> style
    if use_express:
        logger.warning(
            "Voice %s rejected express-as style '%s' for %s; retrying with temperature/prosody.",
            config.azure_speech_voice,
            task.emotion,
            task.key,
        )
        fallback_ssml = _build_ssml(
            task.text,
            config.azure_speech_voice,
            task.mood,
            task.emotion,
            allow_express_as=False,
        )
        retry_result = synthesizer.speak_ssml_async(fallback_ssml).get()
        if retry_result.reason == speechsdk.ResultReason.SynthesizingAudioCompleted:
            return bytes(retry_result.audio_data)
        result = retry_result

    details = speechsdk.SpeechSynthesisCancellationDetails(result)
    raise RuntimeError(
        f"Azure Speech TTS failed for {task.key}: reason={details.reason} error={details.error_details}"
    )


async def _generate_single_audio(
    sem: asyncio.Semaphore,
    task: AudioTask,
    config: FactoryConfig,
    dry_run: bool,
    max_retries: int = 3,
) -> Tuple[str, bytes, str]:
    async with sem:
        if dry_run or not (config.azure_speech_key and config.azure_speech_endpoint):
            return task.key, _make_silent_mp3_stub(), task.filename

        last_err: Exception | None = None
        for attempt in range(1, max_retries + 1):
            try:
                audio_bytes = await asyncio.to_thread(_synthesize_speech_sync, task, config)
                logger.info("Synthesized %s (%d KB MP3 64kbps mono)", task.filename, len(audio_bytes) // 1024)
                return task.key, audio_bytes, task.filename
            except Exception as exc:
                last_err = exc
                if attempt < max_retries:
                    backoff = 2**attempt
                    logger.warning(
                        "Audio %s attempt %d/%d failed: %s (retrying in %ds)",
                        task.key,
                        attempt,
                        max_retries,
                        exc,
                        backoff,
                    )
                    await asyncio.sleep(backoff)

        raise RuntimeError(f"Azure Speech synthesis failed for {task.key}: {last_err}")


async def generate_all_media(
    bundle: CompiledStoryBundle,
    config: FactoryConfig,
    *,
    dry_run: bool = False,
    image_concurrency: int = 1,
    audio_concurrency: int = 6,
) -> GeneratedMedia:
    """Generate 10 WebP images (1280x768) and 34 MP3 clips (64kbps mono) in parallel."""
    image_tasks = build_image_tasks(bundle)
    audio_tasks = build_audio_tasks(bundle)

    if not dry_run and not config.has_flux:
        logger.warning("AZURE_FLUX_* missing; generating dark-noir placeholder WebPs.")
    if not dry_run and not (config.azure_speech_key and config.azure_speech_endpoint):
        logger.warning("AZURE_SPEECH_KEY / AZURE_SPEECH_ENDPOINT missing; generating silent MP3 stubs.")

    logger.info(
        "Synthesizing %d WebP images (semaphore=%d) and %d MP3 clips (semaphore=%d)...",
        len(image_tasks),
        image_concurrency,
        len(audio_tasks),
        audio_concurrency,
    )

    img_sem = asyncio.Semaphore(image_concurrency)
    aud_sem = asyncio.Semaphore(audio_concurrency)

    timeout = httpx.Timeout(120.0, connect=20.0)
    async with httpx.AsyncClient(timeout=timeout) as http_client:
        img_results, aud_results = await asyncio.gather(
            asyncio.gather(
                *[
                    _generate_single_image(http_client, img_sem, t, config, dry_run)
                    for t in image_tasks
                ]
            ),
            asyncio.gather(
                *[
                    _generate_single_audio(aud_sem, t, config, dry_run)
                    for t in audio_tasks
                ]
            ),
        )

    images = {k: b for k, b, _ in img_results}
    image_paths = {k: p for k, _, p in img_results}
    audio = {k: b for k, b, _ in aud_results}
    audio_paths = {k: p for k, _, p in aud_results}

    billable_images = 0 if (dry_run or not config.has_flux) else len(image_tasks)
    total_chars = (
        0
        if (dry_run or not (config.azure_speech_key and config.azure_speech_endpoint))
        else sum(len(t.text) for t in audio_tasks)
    )
    cost_usd = (
        billable_images * COST_FLUX_IMAGE_EACH
        + (total_chars / 1_000_000) * COST_TTS_PER_1M_CHARS
    )

    return GeneratedMedia(
        images=images,
        audio=audio,
        image_paths=image_paths,
        audio_paths=audio_paths,
        cost_usd=round(cost_usd, 4),
    )
