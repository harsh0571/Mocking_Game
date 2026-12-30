"""Local audition script for AUTOPSY's dynamic 2-beat SSML vocal deliveries.

Synthesizes 3 sample roast MP3 clips into factory/tmp_audio/:
  - cold_deadpan.mp3
  - loud_fast_rant.mp3
  - exhausted_sigh.mp3

Usage:
    python factory/test_ssml.py
"""

from __future__ import annotations

import logging
import sys
from pathlib import Path

FACTORY_DIR = Path(__file__).resolve().parent
if str(FACTORY_DIR) not in sys.path:
    sys.path.insert(0, str(FACTORY_DIR))

from config import load_config
from media_gen import _voice_supports_express_as, build_roast_ssml

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("factory.test_ssml")

SAMPLES = [
    (
        "COLD_DEADPAN",
        "cold_deadpan.mp3",
        "You really clicked 'I can explain' in the main group chat.",
        "Congrats, now everybody knows you're a coward and a dumbass.",
    ),
    (
        "LOUD_FAST_RANT",
        "loud_fast_rant.mp3",
        "You pulled your friend into a kiss on the stadium Jumbotron?",
        "What the fuck is wrong with you, that entire section just filmed your goddamn collapse!",
    ),
    (
        "EXHAUSTED_SIGH",
        "exhausted_sigh.mp3",
        "Eight full seconds and zero signs of brain activity.",
        "Even a wet sock has stronger survival instincts than your frozen ass.",
    ),
]


def main() -> None:
    import azure.cognitiveservices.speech as speechsdk

    cfg = load_config()
    if not (cfg.azure_speech_key and cfg.azure_speech_endpoint):
        raise SystemExit(
            "Missing AZURE_SPEECH_KEY or AZURE_SPEECH_ENDPOINT in .env."
        )

    out_dir = FACTORY_DIR / "tmp_audio"
    out_dir.mkdir(parents=True, exist_ok=True)

    speech_config = speechsdk.SpeechConfig(
        subscription=cfg.azure_speech_key,
        endpoint=cfg.azure_speech_endpoint,
    )
    speech_config.speech_synthesis_voice_name = cfg.azure_speech_voice
    speech_config.set_speech_synthesis_output_format(
        speechsdk.SpeechSynthesisOutputFormat.Audio16Khz64KBitRateMonoMp3
    )
    use_express = _voice_supports_express_as(cfg.azure_speech_voice)

    logger.info(
        "Auditioning 3 dynamic SSML deliveries with voice=%s (express-as=%s)...",
        cfg.azure_speech_voice,
        use_express,
    )

    for delivery, filename, setup, punchline in SAMPLES:
        ssml = build_roast_ssml(
            setup,
            punchline,
            delivery,
            cfg.azure_speech_voice,
            allow_express_as=use_express,
        )
        synthesizer = speechsdk.SpeechSynthesizer(
            speech_config=speech_config,
            audio_config=None,
        )
        result = synthesizer.speak_ssml_async(ssml).get()

        if result.reason != speechsdk.ResultReason.SynthesizingAudioCompleted and use_express:
            logger.warning("%s rejected express-as; retrying without express-as.", delivery)
            ssml_no_style = build_roast_ssml(
                setup,
                punchline,
                delivery,
                cfg.azure_speech_voice,
                allow_express_as=False,
            )
            result = synthesizer.speak_ssml_async(ssml_no_style).get()

        if result.reason != speechsdk.ResultReason.SynthesizingAudioCompleted:
            logger.warning("%s SSML failed; falling back to speak_text_async.", delivery)
            result = synthesizer.speak_text_async(f"{setup} {punchline}").get()

        if result.reason != speechsdk.ResultReason.SynthesizingAudioCompleted:
            details = speechsdk.SpeechSynthesisCancellationDetails(result)
            raise RuntimeError(
                f"Failed to synthesize {delivery}: {details.reason} {details.error_details}"
            )

        out_path = out_dir / filename
        out_path.write_bytes(bytes(result.audio_data))
        logger.info("Saved %s (%d KB) [%s]", out_path, len(result.audio_data) // 1024, delivery)

    logger.info("Done! Open %s to audition all 3 clips.", out_dir)


if __name__ == "__main__":
    main()
