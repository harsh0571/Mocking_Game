"""Configuration, style-lock prompts, and narrator voice settings for Story Factory."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from dotenv import load_dotenv

# Load root .env.local first, then .env (matches Next.js precedence)
PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env.local", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)

# ---------------------------------------------------------------------------
# Hardcoded Visual Style Lock (Azure FLUX.2-flex, 1280x768 WebP)
# ---------------------------------------------------------------------------
VISUAL_STYLE_PREFIX = (
    "Dark-comedy noir modern visual novel illustration, cinematic wide 16:10 composition, "
    "deep charcoal shadows (#0B0D12), razor-sharp crimson danger accents (#E11D48), "
    "warm amber rim lighting (#F59E0B), moody atmospheric haze, crisp ink linework, "
    "subtle editorial halftone grain, high-contrast prestige graphic novel art, "
    "expressive lighting, ultra-detailed environment storytelling. "
    "STRICT: no text, no letters, no captions, no speech bubbles, no UI overlays, no watermarks. "
)

IMAGE_WIDTH = 1280
IMAGE_HEIGHT = 768
IMAGE_FORMAT = "WEBP"
IMAGE_WEBP_QUALITY = 82

# ---------------------------------------------------------------------------
# Hardcoded Narrator Voice Settings (Azure Speech SDK Dragon HD Omni)
# Tuned for heated Gen-Z roast energy: frustrated best friend / angry boss
# ---------------------------------------------------------------------------
DEFAULT_SPEECH_VOICE = "en-US-Andrew:DragonHDOmniLatestNeural"
DEFAULT_AUDIO_FORMAT = "audio-16khz-64kbitrate-mono-mp3"

MOOD_PROSODY: dict[str, tuple[str, str]] = {
    # mood/emotion -> (rate, pitch) — heated, punchy, real-human scolding cadence
    "angry": ("+12%", "+3%"),
    "frustrated": ("+13%", "+2%"),
    "shouting": ("+14%", "+5%"),
    "disbelief": ("+11%", "+4%"),
    "sarcastic": ("+10%", "+1%"),
    "smug": ("+11%", "+2%"),
    "alarmed": ("+15%", "+5%"),
    "disappointed": ("+7%", "-1%"),
    "manic": ("+16%", "+6%"),
    "clinical": ("+9%", "+0%"),
    "amused": ("+12%", "+3%"),
    "annoyed": ("+13%", "+2%"),
    "anxious": ("+15%", "+5%"),
    "calm": ("+7%", "+0%"),
    "confident": ("+11%", "+2%"),
    "curious": ("+11%", "+3%"),
    "defeated": ("+6%", "-2%"),
    "ecstatic": ("+15%", "+6%"),
    "excited": ("+14%", "+4%"),
    "friendly": ("+11%", "+2%"),
    "sad": ("+5%", "-2%"),
    "serious": ("+9%", "+0%"),
    "whispering": ("+5%", "-1%"),
    "urgent": ("+17%", "+5%"),
}

# Dragon HD Omni explicit <mstts:express-as> style mapping + temperature for all Dragon HD voices
# Maps story mood/emotion -> (dragon_hd_style, styledegree, temperature)
MOOD_DRAGON_HD_STYLE: dict[str, tuple[str, str, str]] = {
    "angry": ("angry", "1.85", "0.94"),
    "frustrated": ("frustrated", "1.85", "0.94"),
    "shouting": ("shouting", "1.80", "0.96"),
    "disbelief": ("disbelief", "1.85", "0.92"),
    "sarcastic": ("sarcastic", "1.80", "0.92"),
    "smug": ("sarcastic", "1.75", "0.90"),
    "alarmed": ("shouting", "1.70", "0.94"),
    "disappointed": ("frustrated", "1.75", "0.90"),
    "manic": ("excited", "1.85", "0.96"),
    "clinical": ("sarcastic", "1.65", "0.86"),
    "amused": ("sarcastic", "1.75", "0.90"),
    "annoyed": ("annoyed", "1.85", "0.94"),
    "anxious": ("frustrated", "1.70", "0.92"),
    "calm": ("confident", "1.45", "0.82"),
    "confident": ("sarcastic", "1.65", "0.88"),
    "curious": ("disbelief", "1.65", "0.88"),
    "defeated": ("frustrated", "1.75", "0.88"),
    "ecstatic": ("ecstatic", "1.80", "0.96"),
    "excited": ("excited", "1.80", "0.94"),
    "friendly": ("amused", "1.60", "0.88"),
    "sad": ("disappointed", "1.60", "0.84"),
    "serious": ("angry", "1.75", "0.92"),
    "whispering": ("whispering", "1.40", "0.80"),
    "urgent": ("shouting", "1.65", "0.94"),
}

# Default expressive emotion for choice roasts based on player flaw (angry friend / furious boss)
FLAW_ROAST_EMOTION: dict[str, str] = {
    "cowardly": "sarcastic",
    "reckless": "angry",
    "chaotic": "disbelief",
    "paralyzed": "frustrated",
}

# en-US-Andrew:DragonHDOmniLatestNeural supports explicit <mstts:express-as style="..."> tags.
# DragonHDLatestNeural voices fall back automatically to SSML temperature + prosody + breaks.

# ---------------------------------------------------------------------------
# Storage & Cost Estimation Constants (USD)
# ---------------------------------------------------------------------------
DEFAULT_STORAGE_BUCKET = "story-assets"

COST_GPT_INPUT_PER_1M = 0.40       # Estimated gpt-5.4-mini input USD / 1M tokens
COST_GPT_OUTPUT_PER_1M = 1.60      # Estimated gpt-5.4-mini output USD / 1M tokens
COST_FLUX_IMAGE_EACH = 0.04        # Estimated FLUX.2-flex USD / 1280x768 image
COST_TTS_PER_1M_CHARS = 30.00      # Estimated Azure Dragon HD TTS USD / 1M chars

EXPECTED_SCENE_COUNT = 6
EXPECTED_IMAGE_COUNT = 10   # 1 cover + 6 scene frames + 3 archetype ending frames
EXPECTED_AUDIO_COUNT = 41   # 1 intro + 6*(1 narration + 1 options + 3 roasts + 1 timeout) + 4 autopsy verdicts


def _clean_env(name: str, default: str = "") -> str:
    value = os.getenv(name, default).strip()
    # Ignore placeholder strings copied straight from .env.example
    if (
        value.startswith("your-")
        or "://your-" in value
        or "your-foundry-resource" in value
        or "your-project-ref" in value
        or "your-speech-resource" in value
    ):
        return ""
    return value


@dataclass(frozen=True)
class FactoryConfig:
    """Runtime settings resolved from environment variables."""

    # Supabase
    supabase_url: str
    supabase_service_role_key: str
    supabase_storage_bucket: str

    # Azure AI Foundry (gpt-5.4-mini)
    azure_foundry_endpoint: str
    azure_foundry_api_key: str
    azure_foundry_deployment: str
    azure_foundry_api_version: str

    # Azure FLUX.2-flex (1280x768)
    azure_flux_endpoint: str
    azure_flux_api_key: str
    azure_flux_deployment: str
    azure_flux_width: int
    azure_flux_height: int

    # Azure Speech SDK
    azure_speech_endpoint: str
    azure_speech_key: str
    azure_speech_region: str
    azure_speech_voice: str

    # Server & CORS
    app_url: str
    factory_api_key: str
    factory_host: str
    factory_port: int

    @property
    def has_foundry(self) -> bool:
        return bool(self.azure_foundry_endpoint and self.azure_foundry_api_key)

    @property
    def has_flux(self) -> bool:
        return bool(self.azure_flux_endpoint and self.azure_flux_api_key)

    @property
    def has_speech(self) -> bool:
        return bool(self.azure_speech_key and self.azure_speech_endpoint)

    @property
    def has_supabase(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    def readiness_report(self) -> dict[str, bool]:
        return {
            "foundry_gpt": self.has_foundry,
            "flux_images": self.has_flux,
            "azure_speech": self.has_speech,
            "supabase": self.has_supabase,
        }


def load_config() -> FactoryConfig:
    """Instantiate config from environment variables."""
    supabase_url = _clean_env("NEXT_PUBLIC_SUPABASE_URL") or _clean_env("SUPABASE_URL")
    flux_ep = _clean_env("AZURE_FLUX_ENDPOINT").rstrip("/")
    speech_ep = _clean_env("AZURE_SPEECH_ENDPOINT").rstrip("/")
    # Azure AI Foundry multi-service key shares the resource origin when speech endpoint is unset
    if not speech_ep and flux_ep:
        import urllib.parse

        parsed = urllib.parse.urlparse(flux_ep)
        if "services.ai.azure.com" in parsed.netloc:
            speech_ep = f"{parsed.scheme}://{parsed.netloc}"

    return FactoryConfig(
        supabase_url=supabase_url.rstrip("/"),
        supabase_service_role_key=_clean_env("SUPABASE_SERVICE_ROLE_KEY"),
        supabase_storage_bucket=_clean_env("SUPABASE_STORAGE_BUCKET", DEFAULT_STORAGE_BUCKET)
        or DEFAULT_STORAGE_BUCKET,
        azure_foundry_endpoint=_clean_env("AZURE_AI_FOUNDRY_ENDPOINT").rstrip("/"),
        azure_foundry_api_key=_clean_env("AZURE_AI_FOUNDRY_API_KEY"),
        azure_foundry_deployment=_clean_env("AZURE_AI_FOUNDRY_DEPLOYMENT", "gpt-5.4-mini")
        or "gpt-5.4-mini",
        azure_foundry_api_version=_clean_env("AZURE_AI_FOUNDRY_API_VERSION", "2025-04-01-preview")
        or "2025-04-01-preview",
        azure_flux_endpoint=flux_ep,
        azure_flux_api_key=_clean_env("AZURE_FLUX_API_KEY"),
        azure_flux_deployment=_clean_env("AZURE_FLUX_DEPLOYMENT", "FLUX.2-flex")
        or "FLUX.2-flex",
        azure_flux_width=int(_clean_env("AZURE_FLUX_WIDTH", str(IMAGE_WIDTH)) or IMAGE_WIDTH),
        azure_flux_height=int(_clean_env("AZURE_FLUX_HEIGHT", str(IMAGE_HEIGHT)) or IMAGE_HEIGHT),
        azure_speech_endpoint=speech_ep,
        azure_speech_key=_clean_env("AZURE_SPEECH_KEY"),
        azure_speech_region=_clean_env("AZURE_SPEECH_REGION"),
        azure_speech_voice=_clean_env("AZURE_SPEECH_VOICE", DEFAULT_SPEECH_VOICE)
        or DEFAULT_SPEECH_VOICE,
        app_url=_clean_env("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
        or "http://localhost:3000",
        factory_api_key=_clean_env("FACTORY_API_KEY"),
        factory_host=_clean_env("FACTORY_HOST", "0.0.0.0") or "0.0.0.0",
        factory_port=int(_clean_env("FACTORY_PORT", "8000") or 8000),
    )
