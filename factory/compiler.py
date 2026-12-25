"""Story Graph Compiler — AzureOpenAI (gpt-5.4-mini) with strict Pydantic structured outputs."""

from __future__ import annotations

import logging
import re
import time
from typing import Tuple

from openai import AzureOpenAI

from config import (
    COST_GPT_INPUT_PER_1M,
    COST_GPT_OUTPUT_PER_1M,
    FactoryConfig,
)
from schemas import (
    CompiledChoice,
    CompiledEndingCard,
    CompiledScene,
    CompiledStoryBundle,
    CompiledTimeoutOutcome,
)

logger = logging.getLogger("factory.compiler")

SYSTEM_PROMPT = """You are the head writer for AUTOPSY, a dark-comedy noir daily interactive roast story game.
Compile the user's 1-line premise into a razor-sharp 6-scene Foldback Story + 4 ending cards.

STRICT SPECIFICATIONS:
1. Exactly 6 scenes with id "scene-1".."scene-6" and scene_number 1..6.
2. Each scene MUST include:
   - narration_text: 2-3 punchy sentences in a dark-comedy noir tone.
   - image_prompt: concrete visual description (environment, characters, lighting, props). NEVER include text/letters/speech bubbles.
   - timer_seconds: default 8.
   - ui_sabotage: "none" | "dodge_button" | "shrink_timer" | "fake_edit" — use on AT LEAST 2 scenes (include dodge_button, shrink_timer with sarcastic shrink_timer_banner, and fake_edit with humiliating Choice B fake_edit_label).
   - choices: EXACTLY 3 Catch-22 options (A, B, C), each with:
     * label (max 55 characters)
     * flaw_tag ("cowardly" | "reckless" | "chaotic" | "paralyzed")
     * sfx ("record_scratch" | "exasperated_sigh" | "crowd_boo" | "dramatic_sting")
     * roast_text (sharp 1-2 sentence roast)
   - timeout_outcome: brutal 4th hidden option with id="HIDDEN_TIMEOUT", flaw_tag="paralyzed", sfx="exasperated_sigh", and a deadpan roast_text mocking their inability to click in time.
3. Exactly 4 endings covering all four flaw tags: "cowardly", "reckless", "chaotic", "paralyzed".
   Each ending includes diagnosis_code, diagnosis_title, subtitle, clinical_summary, fatal_flaw, prescription, roast_quote, accent_color, and concrete image_prompt (no text/UI).
4. Keep every slug lowercase-hyphenated ASCII. Keep heckle_toast punchy and under 75 characters.
"""


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:64] or "untitled-roast-story"


def _normalize_bundle(bundle: CompiledStoryBundle) -> CompiledStoryBundle:
    """Guarantee deterministic IDs and sabotage companion copy."""
    bundle.slug = _slugify(bundle.slug or bundle.title)

    for idx, scene in enumerate(bundle.scenes, start=1):
        scene.id = f"scene-{idx}"
        scene.scene_number = idx
        for c_idx, choice in enumerate(scene.choices):
            letter = ("a", "b", "c")[c_idx]
            choice.id = f"s{idx}-{letter}"
            choice.label = choice.label[:55]

        scene.timeout_outcome.id = "HIDDEN_TIMEOUT"
        scene.timeout_outcome.flaw_tag = "paralyzed"
        scene.timeout_outcome.sfx = "exasperated_sigh"

        if scene.ui_sabotage == "shrink_timer" and not scene.shrink_timer_banner:
            scene.shrink_timer_banner = (
                "Narrator override: You don't need 8 seconds to panic badly. Take 4."
            )
        if scene.ui_sabotage == "fake_edit" and not scene.fake_edit_label:
            scene.fake_edit_label = "Blame my horoscope live on air"

    return bundle


def compile_story(
    premise: str,
    config: FactoryConfig,
    *,
    dry_run: bool = False,
    max_retries: int = 3,
) -> Tuple[CompiledStoryBundle, float]:
    """Compile a 1-line premise into a validated 6-scene + 4-ending bundle."""
    if dry_run or not config.has_foundry:
        if not dry_run:
            logger.warning(
                "Azure AI Foundry credentials missing; using dry-run mock compiler."
            )
        return _build_dry_run_bundle(premise), 0.0

    client = AzureOpenAI(
        azure_endpoint=config.azure_foundry_endpoint,
        api_key=config.azure_foundry_api_key,
        api_version=config.azure_foundry_api_version,
    )

    last_err: Exception | None = None
    for attempt in range(1, max_retries + 1):
        try:
            logger.info(
                "Compiling 6 scenes + 4 endings via AzureOpenAI (%s) attempt %d/%d...",
                config.azure_foundry_deployment,
                attempt,
                max_retries,
            )
            completion = client.beta.chat.completions.parse(
                model=config.azure_foundry_deployment,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": f"Story premise: {premise.strip()}\nCompile the complete 6-scene, 4-ending Foldback story.",
                    },
                ],
                response_format=CompiledStoryBundle,
                temperature=0.85,
                max_completion_tokens=9500,
            )

            parsed = completion.choices[0].message.parsed
            if parsed is None:
                raise RuntimeError("Empty structured output returned by gpt-5.4-mini.")

            usage = completion.usage
            prompt_tokens = getattr(usage, "prompt_tokens", 0) or 0
            completion_tokens = getattr(usage, "completion_tokens", 0) or 0
            cost_usd = (
                (prompt_tokens / 1_000_000) * COST_GPT_INPUT_PER_1M
                + (completion_tokens / 1_000_000) * COST_GPT_OUTPUT_PER_1M
            )
            logger.info(
                "Compiled %r — tokens: in=%d out=%d, est_cost=$%.4f",
                parsed.title,
                prompt_tokens,
                completion_tokens,
                cost_usd,
            )
            return _normalize_bundle(parsed), round(cost_usd, 4)
        except Exception as exc:
            last_err = exc
            if attempt < max_retries:
                backoff = 2**attempt
                logger.warning(
                    "Compiler attempt %d/%d failed: %s (retrying in %ds)",
                    attempt,
                    max_retries,
                    exc,
                    backoff,
                )
                time.sleep(backoff)

    raise RuntimeError(f"Story compiler failed after {max_retries} retries: {last_err}")


def _build_dry_run_bundle(premise: str) -> CompiledStoryBundle:
    """Deterministic 6-scene + 4-ending bundle for zero-cost local dry runs."""
    clean = premise.strip()
    slug = _slugify(clean)
    sabotages = [
        "dodge_button",
        "shrink_timer",
        "none",
        "fake_edit",
        "none",
        "fake_edit",
    ]
    moods = ["smug", "alarmed", "manic", "disappointed", "alarmed", "clinical"]
    sfx_cycle = ["record_scratch", "dramatic_sting", "crowd_boo"]

    scenes: list[CompiledScene] = []
    for idx in range(1, 7):
        sabotage = sabotages[idx - 1]
        scenes.append(
            CompiledScene(
                id=f"scene-{idx}",
                scene_number=idx,
                title=f"Act {idx}: Escalation Protocol",
                location=f"Sector 0{idx} · {clean[:28]}",
                timestamp_label=f"03:0{idx} AM · DIGNITY {max(8, 95 - idx * 14)}%",
                narrator_mood=moods[idx - 1],  # type: ignore[arg-type]
                narration_text=(
                    f"Welcome to scene {idx} of {clean}. Somehow your last choice made the fluorescent lights flicker harder. "
                    "An alarm politely counts down while three terrible exits stare back at you."
                ),
                image_prompt=(
                    f"Wide noir shot inside scene {idx} of {clean}, lone silhouette framed by "
                    "crimson emergency lights, warm amber reflections on wet floor, heavy shadows."
                ),
                prompt=f"Scene {idx}: Pick your favorite catastrophe before the floor gives out.",
                timer_seconds=8,
                ui_sabotage=sabotage,  # type: ignore[arg-type]
                fake_edit_label=(
                    "Blame my horoscope and sprint into a bookshelf"
                    if sabotage == "fake_edit"
                    else None
                ),
                shrink_timer_banner=(
                    "Narrator override: You already stalled enough. Four seconds."
                    if sabotage == "shrink_timer"
                    else None
                ),
                heckle_toast="Tick-tock, Einstein... dignity expires at zero.",
                choices=[
                    CompiledChoice(
                        id=f"s{idx}-a",
                        label=f"Play it painfully safe ({idx}A)",
                        subtext="Save your pulse, forfeit your spine.",
                        flaw_tag="cowardly",
                        sfx=sfx_cycle[0],  # type: ignore[arg-type]
                        roast_title="Tactical Cowardice",
                        roast_text=f"You tiptoed through scene {idx} like a startled pigeon in corporate loafers.",
                        consequence_snippet="The exit collapses behind you anyway, shoving you forward.",
                        crowd_seed_count=220 + idx * 15,
                    ),
                    CompiledChoice(
                        id=f"s{idx}-b",
                        label=f"Floor the gas blindfolded ({idx}B)",
                        subtext="Speed solves zero problems loudly.",
                        flaw_tag="reckless",
                        sfx=sfx_cycle[1],  # type: ignore[arg-type]
                        roast_title="Impulsive Masterpiece",
                        roast_text=f"Zero planning, maximum noise. Scene {idx} will be cited by insurance lawyers.",
                        consequence_snippet="Dust clears just long enough to push you into the next disaster.",
                        crowd_seed_count=175 + idx * 13,
                    ),
                    CompiledChoice(
                        id=f"s{idx}-c",
                        label=f"Light a match for clout ({idx}C)",
                        subtext="If you fail, make it trend.",
                        flaw_tag="chaotic",
                        sfx=sfx_cycle[2],  # type: ignore[arg-type]
                        roast_title="Plot-Twist Goblin",
                        roast_text=f"You turned scene {idx} into an uninsurable spectacle. Bravo, arsonist.",
                        consequence_snippet="The shockwave conveniently blows the next locked door open.",
                        crowd_seed_count=140 + idx * 19,
                    ),
                ],
                timeout_outcome=CompiledTimeoutOutcome(
                    id="HIDDEN_TIMEOUT",
                    flaw_tag="paralyzed",
                    sfx="exasperated_sigh",
                    roast_title="HIDDEN_TIMEOUT // Loading Spinner",
                    roast_text=f"Eight full seconds and you produced zero motor function. Scene {idx} pressed the worst button for you.",
                    consequence_snippet="Klaxons scream as a trapdoor drops you into the next corridor.",
                    crowd_seed_count=110 + idx * 11,
                ),
            )
        )

    endings = [
        CompiledEndingCard(
            flaw_tag="cowardly",
            diagnosis_code="DX-102-CWD",
            diagnosis_title="Weaponized Spinelessness",
            subtitle="Survived on pure reflex and zero honor.",
            clinical_summary="Chose exits over ethics at every single fork in the crisis.",
            fatal_flaw="Knows the exact dollar price of their principles.",
            prescription="Maintain eye contact during one mildly awkward conversation.",
            roast_quote="At least your sprint form stayed crisp.",
            accent_color="#10B981",
            image_prompt=f"Noir epilogue for {clean}, silhouette slipping quietly through a glowing exit door in heavy shadow.",
        ),
        CompiledEndingCard(
            flaw_tag="reckless",
            diagnosis_code="DX-514-RCK",
            diagnosis_title="Impulsive Adrenaline Idiot",
            subtitle="Pressed the glowing button before reading it.",
            clinical_summary="Zero braking distance between intrusive thought and catastrophe.",
            fatal_flaw="Confuses panic velocity with leadership.",
            prescription="Count to three before touching suspicious levers.",
            roast_quote="Loud, fearless, statistically terrifying.",
            accent_color="#F59E0B",
            image_prompt=f"Noir epilogue for {clean}, shattered safety glass glowing under amber sparks beside a snapped lever.",
        ),
        CompiledEndingCard(
            flaw_tag="chaotic",
            diagnosis_code="DX-777-CHS",
            diagnosis_title="Uninsurable Plot-Twist Goblin",
            subtitle="Escalated every problem out of sheer boredom.",
            clinical_summary="Treated mortal peril like a live audience season finale.",
            fatal_flaw="Deeply allergic to surviving calmly.",
            prescription="Stay away from microphones, matches, and red toggles.",
            roast_quote="You broke the story harder than it broke you.",
            accent_color="#E11D48",
            image_prompt=f"Noir epilogue for {clean}, dramatic crimson spotlight cutting through thick cinematic smoke over chaotic debris.",
        ),
        CompiledEndingCard(
            flaw_tag="paralyzed",
            diagnosis_code="DX-404-PRZ",
            diagnosis_title="Human Loading Spinner",
            subtitle="Stared until 0.0s handled the hard part.",
            clinical_summary="Repeatedly surrendered agency to HIDDEN_TIMEOUT and drained the narrator.",
            fatal_flaw="Needs a committee meeting to pick a lunch burrito.",
            prescription="Pick dinner in under ten seconds tonight.",
            roast_quote="Even the hourglass got exhausted waiting.",
            accent_color="#A855F7",
            image_prompt=f"Noir epilogue for {clean}, frozen figure under harsh overhead spotlight surrounded by towering silent shadows.",
        ),
    ]

    return CompiledStoryBundle(
        slug=slug,
        title=clean[:72].title(),
        tagline=f"Six scenes of terrible judgment inside: {clean}",
        premise=f"Six-scene noir roast dossier for '{clean}'. Every choice exposes a worse flaw.",
        difficulty="brutal",
        estimated_seconds=240,
        narrator_persona="The Forensic Cynic",
        content_warning="Contains dry-run satire, aggressive countdown timers, and UI sabotage.",
        scenes=scenes,
        endings=endings,
    )
