"""Story Graph Compiler — AzureOpenAI (gpt-5.4-mini) with strict Pydantic structured outputs."""

from __future__ import annotations

import logging
import re
import time
from typing import Tuple

from openai import AzureOpenAI, OpenAI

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

SYSTEM_PROMPT = """You are the head writer for AUTOPSY, a brutally funny, unfiltered Gen-Z interactive roast game.
Your narrator sounds like a FURIOUS BEST FRIEND or FED-UP BOSS losing their fucking mind right next to you — raw, loud, exasperated, instantly readable, ZERO poetic nonsense.
Think: "Bro, what the fuck are you doing?!" / "Are you deadass right now?" / "Nah, you're actually cooked."

CONTENT & VOICE RULES (RAW GEN-Z ROAST — 18+ ADULT ENERGY):
- TALK LIKE A REAL 22-YEAR-OLD OR ANGRY BOSS ROASTING SOMEONE TO THEIR FACE. Short, blunt, spoken sentences. Zero literary metaphors, zero LinkedIn-philosopher analogies, zero fancy vocabulary.
- BANNED: abstract/poetic lines like "begging a fire alarm to identify as a candle" or "technology enjoys watching people drown." Nobody talks like that! Every single joke MUST be 100% instantly understandable on the first listen!
- USE REAL, NATURAL CURSE WORDS FOR PUNCH (fuck, fucking, shit, bullshit, damn, ass, hell, dumbass, bastard) — organically, like a pissed-off friend, NOT spammed awkwardly. If you hesitate on a swear word, emit placeholder tokens ({{F}}, {{FG}}, {{SH}}, {{BS}}, {{AS}}, {{DM}}) and the pipeline will resolve them.
- NATURAL GEN-Z ENERGY (use sparingly so it feels authentic, not cringe): bro, deadass, nah, cooked, caught in 4K, folded instantly, zero aura, crashing out, delusional, rent-free, lock in, embarrassing as hell, shut up, stand up, are we serious right now.
- HARD RED LINES: roast CHOICES, EGO, STUPIDITY, AND COWARDICE ONLY. NEVER use slurs or hate speech against race, gender, religion, sexuality, or disability. NO suicide/self-harm, sexual violence, explicit NSFW, graphic gore, or real-world threats.

STRICT SPECIFICATIONS:
1. Exactly 6 scenes with id "scene-1".."scene-6" and scene_number 1..6. Escalate from "Bro wait no" (Scene 1) to full-blown furious exasperation (Scene 6).
2. Each scene MUST include:
   - narration_text: 2-3 short, heated, blunt spoken sentences reacting live like an angry friend/boss watching you ruin everything right in front of them.
   - voice_emotion: use heated Dragon HD emotions ("angry", "frustrated", "shouting", "disbelief", "sarcastic", "annoyed", "excited").
   - image_prompt: concrete visual description (environment, characters, lighting, props). Keep strictly stylized noir PG-13 for image filters — NO blood, gore, death, self-harm, weapons, nudity, or graphic injury. NEVER include text/letters/speech bubbles.
   - timer_seconds: default 8.
   - ui_sabotage: "none" | "dodge_button" | "shrink_timer" | "fake_edit" — use on AT LEAST 2 scenes (include dodge_button, shrink_timer with angry shrink_timer_banner, and fake_edit with humiliating Choice B fake_edit_label).
   - choices: EXACTLY 3 realistic, chaotic Catch-22 options (A, B, C), each with:
     * label (max 55 characters, crisp & easy to read aloud fast)
     * flaw_tag ("cowardly" | "reckless" | "chaotic" | "paralyzed")
     * sfx ("record_scratch" | "exasperated_sigh" | "crowd_boo" | "dramatic_sting")
     * roast_text (1-2 blunt, hilarious, pissed-off sentences — scold them straight to their face with natural swearing & instant Gen-Z punch! Example energy: "Bro, what the fuck was that? You just threw your own friend under a bus to look cool in front of people who don't even remember your name.")
     * voice_emotion (cowardly->"sarcastic", reckless->"angry", chaotic->"disbelief", paralyzed->"frustrated")
   - timeout_outcome: brutal 4th hidden option with id="HIDDEN_TIMEOUT", flaw_tag="paralyzed", sfx="exasperated_sigh", voice_emotion="frustrated", and a furious exasperated roast_text yelling at them for freezing for 8 whole seconds.
3. Exactly 4 endings covering all four flaw tags: "cowardly", "reckless", "chaotic", "paralyzed".
   Each ending includes diagnosis_code, diagnosis_title (blunt, hilarious, Gen-Z screenshot-worthy), subtitle, clinical_summary (sound like an exhausted angry friend reading your rap sheet, NOT a boring textbook), fatal_flaw, prescription (savage real-talk advice), roast_quote (devastating 1-liner with raw energy), voice_emotion ("angry" | "frustrated" | "sarcastic" | "disbelief"), accent_color, and concrete PG-13 image_prompt (no text/UI).
4. Set content_warning to clearly state 18+ raw language, heavy roasting, and adult humor.
5. Keep every slug lowercase-hyphenated ASCII. Keep heckle_toast punchy and under 75 characters.
"""

CRITIC_PROMPT = """You are a ruthless Gen-Z roast editor for AUTOPSY.
Rewrite every stiff, polite, overly clever, or poetic line in this JSON bundle so it sounds like a PISSED-OFF BEST FRIEND or ANGRY BOSS yelling straight to your face: "Bro, what the fuck are you doing?!"
Rules:
1. Keep ALL structural fields identical: same slug, scene ids, scene_number, choice ids, flaw_tags, sfx, ui_sabotage, crowd_seed_count, image_prompt (keep image_prompts strictly PG-13 noir!), diagnosis_code, accent_color.
2. Kill EVERY abstract/poetic metaphor nobody says out loud. Make every single line blunt, spoken, hilarious, immediately understandable on first listen, and naturally laced with real swear words (fuck, fucking, shit, bullshit, damn, ass, hell) where it hits harder.
3. Push voice_emotion values toward "angry", "frustrated", "shouting", "disbelief", "sarcastic", "annoyed".
4. Stay strictly inside hard red lines: NO slurs/hate speech against protected groups, NO self-harm, NO sexual violence/explicit NSFW, NO graphic gore, NO real-world threats. Roast decisions, ego, and stupidity ONLY.
"""

_PROFANITY_PLACEHOLDERS: dict[str, str] = {
    "{{F}}": "fuck",
    "{{FG}}": "fucking",
    "{{SH}}": "shit",
    "{{BS}}": "bullshit",
    "{{AS}}": "ass",
    "{{DM}}": "damn",
    "{{HL}}": "hell",
    "{{MF}}": "motherfucker",
    "{{DA}}": "dumbass",
}


def _resolve_profanity(text: str) -> str:
    """Resolve optional profanity placeholders if the model emitted them."""
    out = text
    for token, word in _PROFANITY_PLACEHOLDERS.items():
        if token in out:
            out = out.replace(token, word)
    return out


def _apply_profanity_resolution(bundle: CompiledStoryBundle) -> CompiledStoryBundle:
    bundle.title = _resolve_profanity(bundle.title)
    bundle.tagline = _resolve_profanity(bundle.tagline)
    bundle.content_warning = _resolve_profanity(bundle.content_warning)
    for scene in bundle.scenes:
        scene.title = _resolve_profanity(scene.title)
        scene.narration_text = _resolve_profanity(scene.narration_text)
        scene.prompt = _resolve_profanity(scene.prompt)
        scene.heckle_toast = _resolve_profanity(scene.heckle_toast)
        if scene.shrink_timer_banner:
            scene.shrink_timer_banner = _resolve_profanity(scene.shrink_timer_banner)
        if scene.fake_edit_label:
            scene.fake_edit_label = _resolve_profanity(scene.fake_edit_label)
        for choice in scene.choices:
            choice.label = _resolve_profanity(choice.label)
            choice.subtext = _resolve_profanity(choice.subtext)
            choice.roast_title = _resolve_profanity(choice.roast_title)
            choice.roast_text = _resolve_profanity(choice.roast_text)
            choice.consequence_snippet = _resolve_profanity(choice.consequence_snippet)
        scene.timeout_outcome.roast_title = _resolve_profanity(scene.timeout_outcome.roast_title)
        scene.timeout_outcome.roast_text = _resolve_profanity(scene.timeout_outcome.roast_text)
        scene.timeout_outcome.consequence_snippet = _resolve_profanity(
            scene.timeout_outcome.consequence_snippet
        )
    for ending in bundle.endings:
        ending.diagnosis_title = _resolve_profanity(ending.diagnosis_title)
        ending.subtitle = _resolve_profanity(ending.subtitle)
        ending.clinical_summary = _resolve_profanity(ending.clinical_summary)
        ending.fatal_flaw = _resolve_profanity(ending.fatal_flaw)
        ending.prescription = _resolve_profanity(ending.prescription)
        ending.roast_quote = _resolve_profanity(ending.roast_quote)
    return bundle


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

    return _apply_profanity_resolution(bundle)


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

    endpoint = config.azure_foundry_endpoint.rstrip("/")
    if "/openai/v1" in endpoint:
        client: OpenAI | AzureOpenAI = OpenAI(
            base_url=endpoint,
            api_key=config.azure_foundry_api_key,
        )
    else:
        client = AzureOpenAI(
            azure_endpoint=endpoint,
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

            # 2nd-pass "Sharp Knife" script critic to eliminate soft filler & raise bite
            polished, critic_cost = _polish_story_bite(client, config, parsed)
            total_cost = round(cost_usd + critic_cost, 4)
            return _normalize_bundle(polished), total_cost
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


def _polish_story_bite(
    client: OpenAI | AzureOpenAI,
    config: FactoryConfig,
    bundle: CompiledStoryBundle,
) -> Tuple[CompiledStoryBundle, float]:
    """Run a 2nd-pass critic to sharpen soft lines without touching structure or PG-13 image prompts."""
    try:
        logger.info("Running 16+ Sharp Knife script critic pass...")
        completion = client.beta.chat.completions.parse(
            model=config.azure_foundry_deployment,
            messages=[
                {"role": "system", "content": CRITIC_PROMPT},
                {
                    "role": "user",
                    "content": (
                        "Sharpen this AUTOPSY story bundle. Return the complete polished bundle:\n"
                        f"{bundle.model_dump_json()}"
                    ),
                },
            ],
            response_format=CompiledStoryBundle,
            temperature=0.7,
            max_completion_tokens=9500,
        )
        polished = completion.choices[0].message.parsed
        if polished is None or len(polished.scenes) != len(bundle.scenes):
            logger.warning("Critic pass returned invalid structure; keeping original bundle.")
            return _apply_profanity_resolution(bundle), 0.0

        # Preserve original PG-13 image prompts unconditionally so FLUX safety stays rock-solid
        for orig_s, new_s in zip(bundle.scenes, polished.scenes):
            new_s.image_prompt = orig_s.image_prompt
        orig_endings = {e.flaw_tag: e.image_prompt for e in bundle.endings}
        for new_e in polished.endings:
            if new_e.flaw_tag in orig_endings:
                new_e.image_prompt = orig_endings[new_e.flaw_tag]

        usage = completion.usage
        in_tok = getattr(usage, "prompt_tokens", 0) or 0
        out_tok = getattr(usage, "completion_tokens", 0) or 0
        cost = (
            (in_tok / 1_000_000) * COST_GPT_INPUT_PER_1M
            + (out_tok / 1_000_000) * COST_GPT_OUTPUT_PER_1M
        )
        logger.info(
            "Critic pass complete — tokens: in=%d out=%d, est_cost=$%.4f",
            in_tok,
            out_tok,
            cost,
        )
        return polished, cost
    except Exception as exc:
        logger.warning("Critic pass failed (%s); keeping original compiled bundle.", exc)
        return _apply_profanity_resolution(bundle), 0.0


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
    emotions = ["amused", "anxious", "excited", "defeated", "anxious", "calm"]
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
                voice_emotion=emotions[idx - 1],  # type: ignore[arg-type]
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
        narrator_persona="The Hype Roaster",
        content_warning="Contains dry-run satire, aggressive countdown timers, and UI sabotage.",
        scenes=scenes,
        endings=endings,
    )
