"""Supabase Storage uploader ('story-assets') & database writer (DRAFT / COMPLETED)."""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path
from typing import Any, Callable, Optional, TypeVar
from uuid import uuid4

from config import FactoryConfig
from media_gen import GeneratedMedia
from schemas import FoldbackStoryManifest

logger = logging.getLogger("factory.uploader")
T = TypeVar("T")


def _with_retry(label: str, fn: Callable[[], T], max_retries: int = 3) -> T:
    last_err: Exception | None = None
    for attempt in range(1, max_retries + 1):
        try:
            return fn()
        except Exception as exc:
            last_err = exc
            if attempt < max_retries:
                backoff = 2**attempt
                logger.warning(
                    "%s attempt %d/%d failed: %s (retrying in %ds)",
                    label,
                    attempt,
                    max_retries,
                    exc,
                    backoff,
                )
                time.sleep(backoff)
    raise RuntimeError(f"{label} failed after {max_retries} retries: {last_err}")


class SupabaseUploader:
    """Uploads assets under {story_slug}/ in bucket 'story-assets' and writes DRAFT rows."""

    def __init__(self, config: FactoryConfig) -> None:
        self.config = config
        self.bucket = config.supabase_storage_bucket
        self._client: Any | None = None

    @property
    def client(self) -> Any:
        if self._client is None:
            if not self.config.has_supabase:
                raise RuntimeError(
                    "Supabase credentials (NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) missing."
                )
            from supabase import create_client

            self._client = create_client(
                self.config.supabase_url,
                self.config.supabase_service_role_key,
            )
        return self._client

    def ensure_bucket(self) -> None:
        try:
            existing = self.client.storage.list_buckets()
            names = {
                (b.get("name") if isinstance(b, dict) else getattr(b, "name", None))
                for b in existing
            }
            if self.bucket not in names:
                self.client.storage.create_bucket(self.bucket, options={"public": True})
                logger.info("Created public Supabase Storage bucket '%s'.", self.bucket)
        except Exception as exc:
            logger.warning("Bucket check skipped (%s); continuing upload.", exc)

    def upload_media(
        self,
        story_slug: str,
        media: GeneratedMedia,
    ) -> tuple[dict[str, str], dict[str, str]]:
        """Upload all 10 WebP images & 34 MP3 clips under {story_slug}/."""
        self.ensure_bucket()
        storage = self.client.storage.from_(self.bucket)

        image_urls: dict[str, str] = {}
        for key, data in media.images.items():
            object_path = f"{story_slug}/{media.image_paths[key]}"
            _with_retry(
                f"upload {object_path}",
                lambda p=object_path, b=data: storage.upload(
                    path=p,
                    file=b,
                    file_options={
                        "content-type": "image/webp",
                        "cache-control": "31536000",
                        "upsert": "true",
                    },
                ),
            )
            image_urls[key] = storage.get_public_url(object_path)

        audio_urls: dict[str, str] = {}
        for key, data in media.audio.items():
            object_path = f"{story_slug}/{media.audio_paths[key]}"
            _with_retry(
                f"upload {object_path}",
                lambda p=object_path, b=data: storage.upload(
                    path=p,
                    file=b,
                    file_options={
                        "content-type": "audio/mpeg",
                        "cache-control": "31536000",
                        "upsert": "true",
                    },
                ),
            )
            audio_urls[key] = storage.get_public_url(object_path)

        logger.info(
            "Uploaded %d WebP images and %d MP3 clips to '%s/%s/'.",
            len(image_urls),
            len(audio_urls),
            self.bucket,
            story_slug,
        )
        return image_urls, audio_urls

    def get_story_id_by_slug(self, slug: str) -> Optional[str]:
        """Return existing story UUID for slug so re-generations preserve FK integrity."""
        try:
            res = (
                self.client.table("stories")
                .select("id")
                .eq("slug", slug)
                .maybe_single()
                .execute()
            )
            if res.data and res.data.get("id"):
                return str(res.data["id"])
        except Exception as exc:
            logger.warning("Could not check existing story slug %s: %s", slug, exc)
        return None

    def get_next_episode_number(self) -> int:
        """Best-effort next episode number based on existing rows in public.stories."""
        try:
            res = self.client.table("stories").select("id", count="exact").execute()
            return int(res.count or 0) + 1
        except Exception:
            return 1

    def insert_draft_story(self, manifest: FoldbackStoryManifest) -> str:
        """Insert or update row in public.stories with status = 'DRAFT' safely preserving id."""
        existing_id = self.get_story_id_by_slug(manifest.slug)
        resolved_id = existing_id or manifest.id
        manifest.id = resolved_id

        row = {
            "id": resolved_id,
            "slug": manifest.slug,
            "title": manifest.title,
            "premise": manifest.synopsis,
            "thumbnail_url": manifest.coverImageUrl,
            "story_manifest": manifest.model_dump(mode="json"),
            "status": "DRAFT",
            "publish_date": None,
        }

        if existing_id:
            res = _with_retry(
                f"update story {manifest.slug}",
                lambda: self.client.table("stories").update(row).eq("id", existing_id).execute(),
            )
        else:
            res = _with_retry(
                f"upsert story {manifest.slug}",
                lambda: self.client.table("stories").upsert(row, on_conflict="slug").execute(),
            )
        rows = res.data or []
        story_id = rows[0]["id"] if rows else resolved_id
        logger.info("Saved DRAFT story '%s' (id=%s).", manifest.slug, story_id)
        return story_id

    def create_job(self, seed_prompt: str, job_id: Optional[str] = None) -> str:
        jid = job_id or str(uuid4())
        if not self.config.has_supabase:
            return jid
        try:
            self.client.table("generation_jobs").upsert(
                {
                    "id": jid,
                    "seed_prompt": seed_prompt,
                    "status": "RUNNING",
                    "cost_usd": 0,
                },
                on_conflict="id",
            ).execute()
        except Exception as exc:
            logger.warning("Could not create generation_jobs row: %s", exc)
        return jid

    def update_job(
        self,
        job_id: str,
        *,
        status: str,
        story_id: Optional[str] = None,
        error_log: Optional[str] = None,
        cost_usd: Optional[float] = None,
    ) -> None:
        if not self.config.has_supabase:
            return
        payload: dict[str, Any] = {"status": status}
        if story_id is not None:
            payload["story_id"] = story_id
        if error_log is not None:
            payload["error_log"] = error_log[:4000]
        if cost_usd is not None:
            payload["cost_usd"] = round(cost_usd, 4)
        try:
            self.client.table("generation_jobs").update(payload).eq("id", job_id).execute()
        except Exception as exc:
            logger.warning("Could not update generation_jobs row %s: %s", job_id, exc)


def write_local_bundle(
    slug: str,
    media: GeneratedMedia,
    manifest: FoldbackStoryManifest,
    output_root: Path,
) -> Path:
    """Save assets + manifest locally when --skip-upload is passed."""
    story_dir = output_root / slug
    story_dir.mkdir(parents=True, exist_ok=True)

    for key, data in media.images.items():
        (story_dir / media.image_paths[key]).write_bytes(data)
    for key, data in media.audio.items():
        (story_dir / media.audio_paths[key]).write_bytes(data)

    (story_dir / "manifest.json").write_text(
        json.dumps(manifest.model_dump(mode="json"), indent=2),
        encoding="utf-8",
    )
    logger.info("Saved local bundle to %s", story_dir)
    return story_dir
