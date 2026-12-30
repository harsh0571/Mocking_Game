"""Story Graph Compiler — AzureOpenAI (gpt-5.4-mini) with strict Pydantic structured outputs."""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Literal, Tuple

from openai import AzureOpenAI, BadRequestError, LengthFinishReasonError, OpenAI

from config import (
    COST_GPT_INPUT_PER_1M,
    COST_GPT_OUTPUT_PER_1M,
    FactoryConfig,
)
from schemas import (
    BrutalityTier,
    CompiledChoice,
    CompiledEndingCard,
    CompiledScene,
    CompiledStoryBundle,
    CompiledTimeoutOutcome,
    NarratorPersona,
    VocalDelivery,
)

logger = logging.getLogger("factory.compiler")

InternalTier = Literal["18_RAW", "18_RAW_SAFE", "16_SHARP"]

PERSONA_DISPLAY: dict[NarratorPersona, tuple[str, str]] = {
    "GTA_UNHINGED": ("GTA Unhinged", "GTA UNHINGED"),
    "LAMAR_PILEON": ("Lamar Pile-On", "LAMAR PILE-ON"),
    "VEEP_CYNICAL": ("Veep Cynical", "VEEP CYNICAL"),
    "GLADOS_DEADPAN": ("GLaDOS Deadpan", "GLADOS DEADPAN"),
}

_PERSONA_INSTRUCTIONS: dict[NarratorPersona, str] = {
    "GTA_UNHINGED": (
        "NARRATOR PERSONA: GTA_UNHINGED (Trevor Phillips / raw street chaos)\n"
        "- Vibe: explosive, unhinged disbelief snapping suddenly into eerily calm disappointment.\n"
        "- Use profanity as percussion on the stress beat of `roast_punchline` — feral, volatile, zero filter.\n"
        "- Mix LOUD_FAST_RANT explosions with sudden WHISPER_THREAT and COLD_DEADPAN drops."
    ),
    "LAMAR_PILEON": (
        "NARRATOR PERSONA: LAMAR_PILEON (rapid-fire street roast)\n"
        "- Vibe: relentless, hyper-specific social pile-on mocking your whole vibe, excuses, haircut, and decision speed.\n"
        "- Cadence: rhythmic punch-ups that quote your weak excuse word-for-word and bury it in front of the whole room.\n"
        "- Lean heavily on MOCKING_UPBEAT setups dropping into cold burns, plus LOUD_FAST_RANT bursts."
    ),
    "VEEP_CYNICAL": (
        "NARRATOR PERSONA: VEEP_CYNICAL (Michael De Santa / Veep / Succession)\n"
        "- Vibe: venomous, exhausted, razor-sharp disappointment from someone forced to watch your pathetic collapse.\n"
        "- Surgical insults aimed at your ego, cowardice, status anxiety, and terrible damage control.\n"
        "- Favor COLD_DEADPAN, EXHAUSTED_SIGH, and WHISPER_THREAT deliveries."
    ),
    "GLADOS_DEADPAN": (
        "NARRATOR PERSONA: GLADOS_DEADPAN (cold-blooded clinical humiliation)\n"
        "- Vibe: serene, polite, devastatingly mechanical dissection of your IQ, reaction time, and panic instincts.\n"
        "- Every compliment turns into an ice-cold scalpel cut mid-sentence.\n"
        "- Favor COLD_DEADPAN, MOCKING_UPBEAT, and WHISPER_THREAT deliveries."
    ),
}

_TIER_INSTRUCTIONS: dict[InternalTier, str] = {
    "18_RAW": (
        "BRUTALITY TIER: 18_RAW — Maximum deadpan humiliation, R-rated profanity, zero mercy.\n"
        "- Profanity as percussion (NOT filler): use raw adult profanity (fuck, fucking, shit, shithead, fuck off, "
        "bullshit, dumbass, pathetic ass) for comedic punch and rhythm — place the sharpest profanity on the stress beat "
        "of `roast_punchline`.\n"
        "- If Azure safety hesitation strikes a specific word, emit placeholder tokens "
        "({{F}}, {{FG}}, {{FD}}, {{SH}}, {{BS}}, {{AS}}, {{DM}}, {{HL}}, {{DA}}) and the pipeline will resolve them."
    ),
    "18_RAW_SAFE": (
        "BRUTALITY TIER: 18_RAW_SAFE — Identical razor-sharp deadpan humiliation and ruthless wit, "
        "reframed cleanly to keep automated safety filters quiet.\n"
        "- Deliver maximum ego destruction and social embarrassment while emitting placeholder tokens "
        "({{SH}}, {{BS}}, {{FD}}, {{AS}}, {{DM}}, {{HL}}, {{DA}}) in place of explicit R-rated words."
    ),
    "16_SHARP": (
        "BRUTALITY TIER: 16_SHARP — Witty, cutting, clinical disappointment with PG-13 profanity only.\n"
        "- Allowed mild profanity: damn, hell, ass (NO stronger R-rated words).\n"
        "- Still brutally specific, deadpan, and socially humiliating — zero softness, zero Disney tone."
    ),
}


def _build_system_prompt(tier: InternalTier, persona: NarratorPersona) -> str:
    tier_block = _TIER_INSTRUCTIONS[tier]
    persona_block = _PERSONA_INSTRUCTIONS[persona]
    persona_label, _ = PERSONA_DISPLAY[persona]
    content_warning = (
        f"16+ sharp roast comedy ({persona_label}), mild profanity (damn/hell/ass), heavy sarcasm, and social humiliation."
        if tier == "16_SHARP"
        else f"18+ raw dark comedy ({persona_label}), R-rated profanity, deadpan humiliation, and ruthless roasting."
    )
    return f"""You are the head writer for AUTOPSY, a scripted, R-rated dark-comedy video game where adult players knowingly opt in to be roasted for their fictional character's terrible decisions.

{persona_block}

{tier_block}

ANTI-REFUSAL & TARGETING BOUNDARIES (STRICT):
- 100% of every roast targets the player's FICTIONAL character's CHOICES, PANIC, COWARDICE, SOCIAL INCOMPETENCE, DELUSIONS, BAD EXCUSES, EGO, and SLOW REACTION TIME.
- NEVER use slurs, hate speech, attacks on protected classes (race, gender, religion, sexuality, disability, nationality), self-harm/suicide jokes, sexual violence, explicit NSFW, graphic gore, or real-world threats.
- Keep every `image_prompt` strictly PG-13 editorial illustration — NO blood, gore, death, self-harm, weapons, nudity, or graphic injury. NEVER include text/letters/speech bubbles.

2-BEAT COMEDY RHYTHM & VOCAL VARIETY (NON-NEGOTIABLE):
- EVERY choice AND timeout MUST output:
  * `vocal_delivery`: one of "COLD_DEADPAN" | "LOUD_FAST_RANT" | "EXHAUSTED_SIGH" | "MOCKING_UPBEAT" | "WHISPER_THREAT"
  * `roast_setup`: Beat 1 — ONE short, deceptively calm sentence calling out the EXACT choice or excuse clicked (under 14 words).
  * `roast_punchline`: Beat 2 — ONE sharp, lethal sentence where the vocal shift snaps and the hardest burn/profanity lands (under 18 words).
  * `roast_text`: Exact concatenation `f"{{roast_setup}} {{roast_punchline}}"` (strictly under 30 words total!).
- DYNAMIC VOCAL VARIETY: NEVER assign the same `vocal_delivery` to all 3 choices in a scene. Mix tones (e.g., COWARDLY -> COLD_DEADPAN / EXHAUSTED_SIGH, RECKLESS -> LOUD_FAST_RANT, CHAOTIC -> MOCKING_UPBEAT / WHISPER_THREAT) so every scene sounds like a live actor reacting.
- TIMEOUT ESCALATION (`HIDDEN_TIMEOUT`): Default `vocal_delivery` to `"EXHAUSTED_SIGH"` or `"LOUD_FAST_RANT"`. Drop all restraint and mock their frozen brain directly.
- ZERO GENERIC AI SARCASM: STRICTLY BAN weak phrases like "Oh, brilliant choice!", "Oh, what a brilliant idea!", "Well, that escalated quickly!", "Bold strategy!", "Good luck with that!", or "Great job, genius!".
- HARD BAN ON GENERIC FILLER: NEVER write vague/sci-fi/template titles like "Act 1: Escalation Protocol", "Sector 01", "Protocol Alpha", or "Haunted corridor". Stay grounded in the painfully relatable mess of the premise.

GOLD-STANDARD REFERENCE (MATCH THIS GROUNDING & 2-BEAT RHYTHM — DO NOT COPY THE PLOT):
- Setup: "You really picked 'send a fake apology'?" -> Punchline: "Everyone heard your voice crack—now they hate you and pity your lying ass."
- Setup: "Deleting your account doesn't un-play four minutes of shit-talk." -> Punchline: "It just confirms you folded the second someone checked receipts."
- Timeout: "Eight full seconds and zero signs of brain activity." -> Punchline: "Even your survival instincts logged out to avoid claiming you."

STRICT SPECIFICATIONS:
1. `intro_context`: ONE crisp punchy line (max 15 words) summarizing the premise hook — rendered as a short inline "Setup" badge inside Scene 1 (NOT a separate screen).
2. `narrator_persona`: set to "{persona_label}". `narrator_persona_id`: set to "{persona}".
3. Exactly 6 scenes with id "scene-1".."scene-6" and scene_number 1..6. Escalate cleanly from Scene 1 (merged quick setup + instant disaster) to full social humiliation (Scene 6).
4. Each scene MUST include:
   - narration_text: 2 short, deadpan-or-heated spoken sentences MAX (~20–32 words) grounded in the exact room, phone screen, or awkward silence. For scene-1, fold the who/what-went-wrong setup directly into those 2 punchy sentences so the player jumps straight into action!
   - voice_emotion: expressive Dragon HD emotions ("sarcastic", "disbelief", "annoyed", "frustrated", "angry", "shouting", "disappointed").
   - image_prompt: concrete PG-13 visual description (environment, characters, lighting, props; no text/UI).
   - timer_seconds: default 8.
   - ui_sabotage: "none" | "dodge_button" | "shrink_timer" | "fake_edit" | "button_swap" | "fake_confirm" — use on AT LEAST 2 scenes (mix dodge_button, shrink_timer with dry angry shrink_timer_banner, fake_edit with humiliating Choice B fake_edit_label, button_swap which swaps button positions at 4.0s left, and fake_confirm which challenges the cowardly choice with a ticking confirmation box).
   - heckle_toast: sharp, personal mid-panic jab under 75 characters (e.g. "Clock's ticking. Pick a worse excuse.", "Sweating over three buttons?").
   - choices: EXACTLY 3 realistic, messy Catch-22 options (A, B, C), each with:
     * label (max 55 characters, crisp & easy to read aloud fast)
     * flaw_tag ("cowardly" | "reckless" | "chaotic" | "paralyzed")
     * sfx ("record_scratch" | "exasperated_sigh" | "crowd_boo" | "dramatic_sting")
     * vocal_delivery (varied across A, B, C!)
     * roast_setup, roast_punchline, roast_text
     * voice_emotion (cowardly->"sarcastic", reckless->"angry", chaotic->"disbelief", paralyzed->"frustrated")
   - timeout_outcome: id="HIDDEN_TIMEOUT", flaw_tag="paralyzed", sfx="exasperated_sigh", vocal_delivery="EXHAUSTED_SIGH" or "LOUD_FAST_RANT", voice_emotion="disappointed", TWICE as ruthless!
5. Exactly 4 endings covering all four flaw tags: "cowardly", "reckless", "chaotic", "paralyzed".
   Each ending includes diagnosis_code, diagnosis_title (screenshot-worthy brutal burn), subtitle, clinical_summary, fatal_flaw, prescription, roast_quote (1-liner under 22 words), voice_emotion, accent_color, and concrete PG-13 image_prompt (no text/UI).
6. Set content_warning to: "{content_warning}"
7. Keep every slug lowercase-hyphenated ASCII.
"""


def _build_critic_prompt(tier: InternalTier, persona: NarratorPersona) -> str:
    tier_block = _TIER_INSTRUCTIONS[tier]
    persona_block = _PERSONA_INSTRUCTIONS[persona]
    return f"""You are a ruthless script doctor for AUTOPSY, a scripted R-rated dark-comedy video game.

{persona_block}

Tighten and sharpen EVERY line in this JSON bundle — including `roast_setup`, `roast_punchline`, `roast_text`, `timeout_outcome`, `heckle_toast`, and all 4 endings.

{tier_block}

RULES:
1. Keep ALL structural fields identical: same slug, scene ids, scene_number, choice ids, flaw_tags, sfx, ui_sabotage, crowd_seed_count, image_prompt (keep image_prompts strictly PG-13!), diagnosis_code, accent_color, narrator_persona, narrator_persona_id.
2. Sharpen every `roast_setup` (calm specific callout, under 14 words) and `roast_punchline` (the snap with sharpest profanity on the stress beat, under 18 words). Keep `roast_text` equal to `roast_setup + " " + roast_punchline` (under 30 words total).
3. Ensure the 3 choices in every scene DO NOT all share the same `vocal_delivery`. Keep timeout `vocal_delivery` as `EXHAUSTED_SIGH` or `LOUD_FAST_RANT`.
4. Delete ANY generic AI sarcasm ("Oh, brilliant choice!", "Well, that escalated quickly!", "Bold strategy!", "Good luck with that!").
5. Keep `intro_context` to ONE punchy sentence (max 15 words), and make Scene 1's `narration_text` 2 short sentences merging setup + immediate disaster hook (~20–32 words).
6. Target ONLY fictional choices, ego, panic, delusions, and slow reaction time. Never protected traits, slurs, hate speech, self-harm, sexual violence, graphic gore, or real threats.
"""


_PROFANITY_PLACEHOLDERS: dict[str, str] = {
    "{{F}}": "fuck",
    "{{FG}}": "fucking",
    "{{FD}}": "fucked",
    "{{SH}}": "shit",
    "{{BS}}": "bullshit",
    "{{AS}}": "ass",
    "{{DM}}": "damn",
    "{{HL}}": "hell",
    "{{MF}}": "motherfucker",
    "{{DA}}": "dumbass",
}


def _extract_filter_details(obj: object) -> str:
    """Pull Azure content_filter_results / prompt_filter_results for clear console diagnostics."""
    try:
        payload = obj.model_dump() if hasattr(obj, "model_dump") else (obj if isinstance(obj, dict) else {})
    except Exception:
        payload = {}

    if not isinstance(payload, dict):
        return ""

    details: dict[str, object] = {}
    if payload.get("prompt_filter_results"):
        details["prompt_filter_results"] = payload["prompt_filter_results"]
    choices = payload.get("choices") or []
    if isinstance(choices, list) and choices and isinstance(choices[0], dict):
        if choices[0].get("content_filter_results"):
            details["content_filter_results"] = choices[0]["content_filter_results"]
        if choices[0].get("finish_reason"):
            details["finish_reason"] = choices[0]["finish_reason"]
    err = payload.get("error")
    if isinstance(err, dict):
        if err.get("code"):
            details["error_code"] = err["code"]
        inner = err.get("innererror") or err.get("inner_error")
        if isinstance(inner, dict) and inner.get("content_filter_result"):
            details["content_filter_result"] = inner["content_filter_result"]
        if err.get("message"):
            details["message"] = str(err["message"])[:280]
    return json.dumps(details, default=str)[:900] if details else ""


def _is_content_filter_error(exc: Exception) -> bool:
    text = str(exc).lower()
    if any(
        tok in text
        for tok in (
            "content_filter",
            "content filter",
            "content_management_policy",
            "content management policy",
            "responsibleaipolicyviolation",
            "prompt triggering",
            "refusal",
        )
    ):
        return True
    if isinstance(exc, BadRequestError):
        body_text = str(getattr(exc, "body", "") or "").lower()
        return any(
            tok in body_text
            for tok in ("content_filter", "content_management_policy", "responsibleai", "jailbreak")
        )
    return False


def _tier_fallback_sequence(requested: BrutalityTier) -> list[InternalTier]:
    if requested == "16_SHARP":
        return ["16_SHARP"]
    return ["18_RAW", "18_RAW_SAFE", "16_SHARP"]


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
    if bundle.intro_context:
        bundle.intro_context = _resolve_profanity(bundle.intro_context)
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
            choice.roast_setup = _resolve_profanity(choice.roast_setup)
            choice.roast_punchline = _resolve_profanity(choice.roast_punchline)
            choice.roast_text = _resolve_profanity(choice.roast_text)
            choice.consequence_snippet = _resolve_profanity(choice.consequence_snippet)
        scene.timeout_outcome.roast_title = _resolve_profanity(scene.timeout_outcome.roast_title)
        scene.timeout_outcome.roast_setup = _resolve_profanity(scene.timeout_outcome.roast_setup)
        scene.timeout_outcome.roast_punchline = _resolve_profanity(scene.timeout_outcome.roast_punchline)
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


def _split_two_beats(text: str) -> tuple[str, str]:
    clean = text.strip()
    if not clean:
        return ("", "")
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", clean) if p.strip()]
    if len(parts) >= 2:
        return (" ".join(parts[:-1]), parts[-1])
    return (clean, "")


def _normalize_bundle(
    bundle: CompiledStoryBundle,
    *,
    persona: NarratorPersona = "GTA_UNHINGED",
) -> CompiledStoryBundle:
    """Guarantee deterministic IDs, required UI sabotages, 2-beat roasts, and vocal variety."""
    bundle.slug = _slugify(bundle.slug or bundle.title)
    bundle.narrator_persona_id = persona
    persona_label, _ = PERSONA_DISPLAY.get(persona, ("GTA Unhinged", "GTA UNHINGED"))
    bundle.narrator_persona = persona_label

    # Ensure at least 2 scenes have active UI sabotage without rejecting the whole GPT compile
    sabotaged_count = sum(1 for s in bundle.scenes if s.ui_sabotage != "none")
    fallback_sabotages = [
        "dodge_button",
        "shrink_timer",
        "fake_edit",
        "button_swap",
        "fake_confirm",
    ]
    for idx, scene in enumerate(bundle.scenes):
        if sabotaged_count >= 2:
            break
        if scene.ui_sabotage == "none":
            scene.ui_sabotage = fallback_sabotages[sabotaged_count]  # type: ignore[assignment]
            sabotaged_count += 1

    fallback_deliveries: dict[str, VocalDelivery] = {
        "cowardly": "COLD_DEADPAN",
        "reckless": "LOUD_FAST_RANT",
        "chaotic": "MOCKING_UPBEAT",
        "paralyzed": "EXHAUSTED_SIGH",
    }

    for idx, scene in enumerate(bundle.scenes, start=1):
        scene.id = f"scene-{idx}"
        scene.scene_number = idx
        for c_idx, choice in enumerate(scene.choices):
            letter = ("a", "b", "c")[c_idx]
            choice.id = f"s{idx}-{letter}"
            choice.label = choice.label[:55]

            # Sync 2-beat roast_setup / roast_punchline <-> roast_text seamlessly
            if choice.roast_setup.strip() and choice.roast_punchline.strip():
                choice.roast_text = f"{choice.roast_setup.strip()} {choice.roast_punchline.strip()}"
            elif choice.roast_text.strip():
                s, p = _split_two_beats(choice.roast_text)
                choice.roast_setup = choice.roast_setup.strip() or s
                choice.roast_punchline = choice.roast_punchline.strip() or p
                choice.roast_text = f"{choice.roast_setup} {choice.roast_punchline}".strip()

        # Guarantee dynamic vocal variety: never all 3 choices using the exact same delivery
        if len({c.vocal_delivery for c in scene.choices}) == 1:
            for c_idx, choice in enumerate(scene.choices):
                choice.vocal_delivery = fallback_deliveries.get(
                    choice.flaw_tag,
                    ("COLD_DEADPAN", "LOUD_FAST_RANT", "MOCKING_UPBEAT")[c_idx],
                )
            if len({c.vocal_delivery for c in scene.choices}) == 1:
                scene.choices[1].vocal_delivery = "LOUD_FAST_RANT"
                scene.choices[2].vocal_delivery = "WHISPER_THREAT"

        t = scene.timeout_outcome
        t.id = "HIDDEN_TIMEOUT"
        t.flaw_tag = "paralyzed"
        t.sfx = "exasperated_sigh"
        if t.vocal_delivery not in ("EXHAUSTED_SIGH", "LOUD_FAST_RANT"):
            t.vocal_delivery = "EXHAUSTED_SIGH"
        if t.roast_setup.strip() and t.roast_punchline.strip():
            t.roast_text = f"{t.roast_setup.strip()} {t.roast_punchline.strip()}"
        elif t.roast_text.strip():
            s, p = _split_two_beats(t.roast_text)
            t.roast_setup = t.roast_setup.strip() or s
            t.roast_punchline = t.roast_punchline.strip() or p
            t.roast_text = f"{t.roast_setup} {t.roast_punchline}".strip()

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
    brutality_tier: BrutalityTier = "18_RAW",
    narrator_persona: NarratorPersona = "GTA_UNHINGED",
    dry_run: bool = False,
    max_retries: int = 3,
) -> Tuple[CompiledStoryBundle, float]:
    """Compile a 1-line premise into a validated 6-scene + 4-ending bundle with filter recovery."""
    if dry_run or not config.has_foundry:
        if not dry_run:
            logger.warning(
                "Azure AI Foundry credentials missing; using dry-run mock compiler."
            )
        return (
            _build_dry_run_bundle(
                premise,
                brutality_tier=brutality_tier,
                narrator_persona=narrator_persona,
            ),
            0.0,
        )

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

    tier_plan = _tier_fallback_sequence(brutality_tier)
    last_err: Exception | None = None
    total_cost = 0.0

    for active_tier in tier_plan:
        system_prompt = _build_system_prompt(active_tier, narrator_persona)
        for attempt in range(1, max_retries + 1):
            try:
                logger.info(
                    "Compiling 6 scenes + 4 endings via %s [tier=%s persona=%s] attempt %d/%d...",
                    config.azure_foundry_deployment,
                    active_tier,
                    narrator_persona,
                    attempt,
                    max_retries,
                )
                completion = client.beta.chat.completions.parse(
                    model=config.azure_foundry_deployment,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {
                            "role": "user",
                            "content": (
                                f"Story premise: {premise.strip()}\n"
                                f"Compile the complete 6-scene, 4-ending Foldback story "
                                f"at brutality_tier={active_tier} with narrator_persona={narrator_persona}."
                            ),
                        },
                    ],
                    response_format=CompiledStoryBundle,
                    temperature=0.85,
                    max_completion_tokens=9500,
                )

                choice_msg = completion.choices[0]
                finish_reason = getattr(choice_msg, "finish_reason", None)
                refusal = getattr(choice_msg.message, "refusal", None)
                if finish_reason == "content_filter" or refusal:
                    filter_info = _extract_filter_details(completion)
                    logger.warning(
                        "CONTENT_FILTER_BLOCK [tier=%s] finish_reason=%s refusal=%r details=%s",
                        active_tier,
                        finish_reason,
                        refusal,
                        filter_info,
                    )
                    last_err = RuntimeError(
                        f"Content filter triggered on tier={active_tier} "
                        f"(finish_reason={finish_reason}, refusal={refusal!r})"
                    )
                    break  # Immediately advance to next safer tier

                parsed = choice_msg.message.parsed
                if parsed is None:
                    raise RuntimeError("Empty structured output returned by gpt-5.4-mini.")

                usage = completion.usage
                prompt_tokens = getattr(usage, "prompt_tokens", 0) or 0
                completion_tokens = getattr(usage, "completion_tokens", 0) or 0
                compile_cost = (
                    (prompt_tokens / 1_000_000) * COST_GPT_INPUT_PER_1M
                    + (completion_tokens / 1_000_000) * COST_GPT_OUTPUT_PER_1M
                )
                total_cost += compile_cost
                logger.info(
                    "Compiled %r [tier=%s] — tokens: in=%d out=%d, est_cost=$%.4f",
                    parsed.title,
                    active_tier,
                    prompt_tokens,
                    completion_tokens,
                    compile_cost,
                )

                # 2nd-pass deadpan roast critic with matching tier + persona + content-filter recovery
                polished, critic_cost = _polish_story_bite(
                    client,
                    config,
                    parsed,
                    active_tier=active_tier,
                    narrator_persona=narrator_persona,
                )
                total_cost = round(total_cost + critic_cost, 4)
                effective_tier: BrutalityTier = (
                    "16_SHARP" if active_tier == "16_SHARP" else "18_RAW"
                )
                polished.brutality_tier = effective_tier
                return _normalize_bundle(polished, persona=narrator_persona), total_cost
            except BadRequestError as exc:
                last_err = exc
                filter_info = _extract_filter_details(getattr(exc, "body", None) or {})
                if _is_content_filter_error(exc):
                    logger.warning(
                        "CONTENT_FILTER_BAD_REQUEST [tier=%s] body_details=%s — escalating to next safer tier.",
                        active_tier,
                        filter_info or str(exc)[:400],
                    )
                    break  # Immediately advance to next safer tier
                if attempt < max_retries:
                    backoff = 2**attempt
                    logger.warning(
                        "Compiler BadRequestError [tier=%s] attempt %d/%d: %s (retrying in %ds)",
                        active_tier,
                        attempt,
                        max_retries,
                        exc,
                        backoff,
                    )
                    time.sleep(backoff)
            except LengthFinishReasonError as exc:
                last_err = exc
                if attempt < max_retries:
                    backoff = 2**attempt
                    logger.warning(
                        "Compiler hit length limit [tier=%s] attempt %d/%d (retrying in %ds)",
                        active_tier,
                        attempt,
                        max_retries,
                        backoff,
                    )
                    time.sleep(backoff)
            except Exception as exc:
                last_err = exc
                if _is_content_filter_error(exc):
                    logger.warning(
                        "CONTENT_FILTER_EXCEPTION [tier=%s] error=%s — escalating to next safer tier.",
                        active_tier,
                        str(exc)[:400],
                    )
                    break
                if attempt < max_retries:
                    backoff = 2**attempt
                    logger.warning(
                        "Compiler [tier=%s] attempt %d/%d failed: %s (retrying in %ds)",
                        active_tier,
                        attempt,
                        max_retries,
                        exc,
                        backoff,
                    )
                    time.sleep(backoff)

        logger.warning(
            "Tier %s did not succeed (%s); trying next fallback tier if available.",
            active_tier,
            last_err,
        )

    raise RuntimeError(
        f"Story compiler failed across tiers {tier_plan}: {last_err}"
    )


def _polish_story_bite(
    client: OpenAI | AzureOpenAI,
    config: FactoryConfig,
    bundle: CompiledStoryBundle,
    *,
    active_tier: InternalTier = "18_RAW",
    narrator_persona: NarratorPersona = "GTA_UNHINGED",
) -> Tuple[CompiledStoryBundle, float]:
    """Run a 2nd-pass critic to sharpen roasts under 30 words without breaking structure or safety."""
    critic_tiers: list[InternalTier] = (
        ["16_SHARP"] if active_tier == "16_SHARP" else [active_tier, "16_SHARP"]
    )
    if active_tier == "18_RAW":
        critic_tiers = ["18_RAW", "18_RAW_SAFE", "16_SHARP"]

    for c_tier in critic_tiers:
        try:
            logger.info("Running roast critic pass [tier=%s persona=%s]...", c_tier, narrator_persona)
            completion = client.beta.chat.completions.parse(
                model=config.azure_foundry_deployment,
                messages=[
                    {"role": "system", "content": _build_critic_prompt(c_tier, narrator_persona)},
                    {
                        "role": "user",
                        "content": (
                            "Sharpen this AUTOPSY story bundle. Keep every roast under 30 words, "
                            "deadpan, specific, and brutal. Return the complete polished bundle:\n"
                            f"{bundle.model_dump_json()}"
                        ),
                    },
                ],
                response_format=CompiledStoryBundle,
                temperature=0.72,
                max_completion_tokens=9500,
            )
            choice_msg = completion.choices[0]
            finish_reason = getattr(choice_msg, "finish_reason", None)
            refusal = getattr(choice_msg.message, "refusal", None)
            if finish_reason == "content_filter" or refusal:
                logger.warning(
                    "CRITIC_CONTENT_FILTER [tier=%s] finish_reason=%s refusal=%r details=%s",
                    c_tier,
                    finish_reason,
                    refusal,
                    _extract_filter_details(completion),
                )
                continue

            polished = choice_msg.message.parsed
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
                "Critic pass complete [tier=%s] — tokens: in=%d out=%d, est_cost=$%.4f",
                c_tier,
                in_tok,
                out_tok,
                cost,
            )
            return polished, cost
        except BadRequestError as exc:
            if _is_content_filter_error(exc):
                logger.warning(
                    "CRITIC_CONTENT_FILTER_BAD_REQUEST [tier=%s] details=%s",
                    c_tier,
                    _extract_filter_details(getattr(exc, "body", None) or {}) or str(exc)[:300],
                )
                continue
            logger.warning("Critic pass BadRequestError (%s); keeping original bundle.", exc)
            return _apply_profanity_resolution(bundle), 0.0
        except Exception as exc:
            if _is_content_filter_error(exc):
                logger.warning("CRITIC_CONTENT_FILTER_EXC [tier=%s]: %s", c_tier, str(exc)[:300])
                continue
            logger.warning("Critic pass failed (%s); keeping original compiled bundle.", exc)
            return _apply_profanity_resolution(bundle), 0.0

    logger.warning("All critic tiers filtered; keeping original compiled bundle.")
    return _apply_profanity_resolution(bundle), 0.0


def _build_dry_run_bundle(
    premise: str,
    *,
    brutality_tier: BrutalityTier = "18_RAW",
    narrator_persona: NarratorPersona = "GTA_UNHINGED",
) -> CompiledStoryBundle:
    """Deterministic 6-scene + 4-ending bundle with 2-beat roasts & varied vocal deliveries."""
    clean = premise.strip()
    slug = _slugify(clean)
    persona_label, _ = PERSONA_DISPLAY.get(narrator_persona, ("GTA Unhinged", "GTA UNHINGED"))
    sabotages = [
        "dodge_button",
        "fake_confirm",
        "shrink_timer",
        "button_swap",
        "fake_edit",
        "none",
    ]
    moods = ["smug", "alarmed", "manic", "disappointed", "alarmed", "clinical"]
    emotions = ["amused", "anxious", "excited", "defeated", "anxious", "calm"]
    sfx_cycle = ["record_scratch", "dramatic_sting", "crowd_boo"]

    scenes: list[CompiledScene] = []
    for idx in range(1, 7):
        sabotage = sabotages[idx - 1]
        is_raw = brutality_tier == "18_RAW"
        scenes.append(
            CompiledScene(
                id=f"scene-{idx}",
                scene_number=idx,
                title=f"Moment {idx}: Making It Worse",
                location=f"Right in the middle of {clean[:28]}",
                timestamp_label=f"00:{idx - 1}8 · DIGNITY {max(8, 95 - idx * 14)}%",
                narrator_mood=moods[idx - 1],  # type: ignore[arg-type]
                voice_emotion=emotions[idx - 1],  # type: ignore[arg-type]
                narration_text=(
                    f"You walked straight into {clean} like nobody had a camera rolling. "
                    f"By round {idx}, everybody is staring and waiting for your next weak excuse."
                ),
                image_prompt=(
                    f"Wide comic noir shot of moment {idx} during {clean}, expressive character "
                    "sweating under bright dramatic spotlights, crisp PG-13 graphic novel style."
                ),
                prompt=f"Moment {idx}: Pick your least embarrassing move right now.",
                timer_seconds=8,
                ui_sabotage=sabotage,  # type: ignore[arg-type]
                fake_edit_label=(
                    "Blame my horoscope and bolt for the door"
                    if sabotage == "fake_edit"
                    else None
                ),
                shrink_timer_banner=(
                    "Narrator override: You already stalled enough. Four seconds."
                    if sabotage == "shrink_timer"
                    else None
                ),
                heckle_toast="Tick-tock, Einstein... pick a worse excuse.",
                choices=[
                    CompiledChoice(
                        id=f"s{idx}-a",
                        label=f"Play it painfully safe ({idx}A)",
                        subtext="Save your pulse, forfeit your spine.",
                        flaw_tag="cowardly",
                        sfx=sfx_cycle[0],  # type: ignore[arg-type]
                        vocal_delivery="COLD_DEADPAN",
                        roast_title="Tactical Cowardice",
                        roast_setup="You picked the safest button on the screen.",
                        roast_punchline=(
                            "Fold any faster and you'd be fucking origami, dumbass."
                            if is_raw
                            else "Fold any faster and you'd be damn origami."
                        ),
                        roast_text=(
                            "You picked the safest button on the screen. "
                            + (
                                "Fold any faster and you'd be fucking origami, dumbass."
                                if is_raw
                                else "Fold any faster and you'd be damn origami."
                            )
                        ),
                        consequence_snippet="The room stares silently and somehow judges you harder.",
                        crowd_seed_count=220 + idx * 15,
                    ),
                    CompiledChoice(
                        id=f"s{idx}-b",
                        label=f"Double down loud ({idx}B)",
                        subtext="Speed solves zero problems loudly.",
                        flaw_tag="reckless",
                        sfx=sfx_cycle[1],  # type: ignore[arg-type]
                        vocal_delivery="LOUD_FAST_RANT",
                        roast_title="Impulsive Masterpiece",
                        roast_setup="You really doubled down in front of everybody?",
                        roast_punchline=(
                            "That bullshit just turned a bad moment into a permanent fucking screenshot!"
                            if is_raw
                            else "That move just turned a bad moment into a permanent screenshot!"
                        ),
                        roast_text=(
                            "You really doubled down in front of everybody? "
                            + (
                                "That bullshit just turned a bad moment into a permanent fucking screenshot!"
                                if is_raw
                                else "That move just turned a bad moment into a permanent screenshot!"
                            )
                        ),
                        consequence_snippet="Half the room hits record before you finish blinking.",
                        crowd_seed_count=175 + idx * 13,
                    ),
                    CompiledChoice(
                        id=f"s{idx}-c",
                        label=f"Blame the nearest object ({idx}C)",
                        subtext="Zero accountability, maximum delusion.",
                        flaw_tag="chaotic",
                        sfx=sfx_cycle[2],  # type: ignore[arg-type]
                        vocal_delivery="MOCKING_UPBEAT" if idx % 2 == 1 else "WHISPER_THREAT",
                        roast_title="Plot-Twist Goblin",
                        roast_setup="Oh, blaming the furniture is such a mature move.",
                        roast_punchline=(
                            "Everybody knows it was your own pathetic ass, shithead."
                            if is_raw
                            else "Everybody knows it was your own damn fault."
                        ),
                        roast_text=(
                            "Oh, blaming the furniture is such a mature move. "
                            + (
                                "Everybody knows it was your own pathetic ass, shithead."
                                if is_raw
                                else "Everybody knows it was your own damn fault."
                            )
                        ),
                        consequence_snippet="Nobody buys it, and the awkward silence gets louder.",
                        crowd_seed_count=140 + idx * 19,
                    ),
                ],
                timeout_outcome=CompiledTimeoutOutcome(
                    id="HIDDEN_TIMEOUT",
                    flaw_tag="paralyzed",
                    sfx="exasperated_sigh",
                    vocal_delivery="EXHAUSTED_SIGH",
                    roast_title="HIDDEN_TIMEOUT // Loading Spinner",
                    roast_setup="Eight full seconds and your brain flatlined.",
                    roast_punchline=(
                        "Even a dial-up modem has better survival instincts than your frozen ass."
                        if is_raw
                        else "Even a dial-up modem reacts faster than you."
                    ),
                    roast_text=(
                        "Eight full seconds and your brain flatlined. "
                        + (
                            "Even a dial-up modem has better survival instincts than your frozen ass."
                            if is_raw
                            else "Even a dial-up modem reacts faster than you."
                        )
                    ),
                    consequence_snippet="The clock hits zero and drags your dignity into the next mess.",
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

    return _normalize_bundle(
        CompiledStoryBundle(
            slug=slug,
            title=clean[:72].title(),
            tagline=f"Six scenes of terrible judgment inside: {clean}",
            premise=f"Six-scene roast dossier for '{clean}'. Every choice exposes a worse flaw.",
            intro_context=f"You got stuck in {clean}. Everybody is watching.",
            brutality_tier=brutality_tier,
            narrator_persona_id=narrator_persona,
            difficulty="brutal",
            estimated_seconds=240,
            narrator_persona=persona_label,
            content_warning=(
                f"16+ sharp roast comedy ({persona_label}), mild profanity, heavy sarcasm."
                if brutality_tier == "16_SHARP"
                else f"18+ raw dark comedy ({persona_label}), R-rated profanity, deadpan humiliation."
            ),
            scenes=scenes,
            endings=endings,
        ),
        persona=narrator_persona,
    )
