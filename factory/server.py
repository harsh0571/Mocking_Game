"""Lightweight FastAPI wrapper so the Next.js Admin Studio can trigger Story Factory jobs.

Usage:
    uvicorn factory.server:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import logging
import sys
from pathlib import Path
from typing import Optional
from uuid import uuid4

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

FACTORY_DIR = Path(__file__).resolve().parent
if str(FACTORY_DIR) not in sys.path:
    sys.path.insert(0, str(FACTORY_DIR))

from config import load_config
from pipeline import run_pipeline
from schemas import GenerateJobRequest, GenerateJobResponse, JobStatusResponse
from uploader import SupabaseUploader

logger = logging.getLogger("factory.server")

config = load_config()
app = FastAPI(
    title="AUTOPSY Story Factory API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[config.app_url, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_JOB_STATE: dict[str, JobStatusResponse] = {}


def _verify_api_key(x_factory_key: Optional[str]) -> None:
    if config.factory_api_key and x_factory_key != config.factory_api_key:
        raise HTTPException(status_code=401, detail="Invalid or missing X-Factory-Key header.")


async def _execute_job(job_id: str, req: GenerateJobRequest) -> None:
    def on_progress(stage: str) -> None:
        state = _JOB_STATE.get(job_id)
        if state:
            state.stage = stage

    try:
        result = await run_pipeline(
            req.premise,
            config=config,
            job_id=job_id,
            dry_run=req.dry_run,
            skip_upload=req.skip_upload,
            image_concurrency=req.image_concurrency,
            audio_concurrency=req.audio_concurrency,
            on_progress=on_progress,
        )
        _JOB_STATE[job_id] = JobStatusResponse(
            job_id=job_id,
            status="COMPLETED",
            stage="Completed and saved as DRAFT",
            story_id=str(result.get("story_id") or ""),
            slug=str(result.get("slug") or ""),
            cost_usd=float(result.get("cost_usd") or 0.0),
        )
    except Exception as exc:
        logger.exception("Background job %s failed", job_id)
        _JOB_STATE[job_id] = JobStatusResponse(
            job_id=job_id,
            status="FAILED",
            stage="Failed",
            error_log=str(exc),
        )


@app.get("/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "service": "autopsy-story-factory",
        "providers": config.readiness_report(),
        "active_jobs": sum(1 for j in _JOB_STATE.values() if j.status == "RUNNING"),
    }


@app.post("/generate", status_code=202, response_model=GenerateJobResponse)
async def trigger_generation(
    req: GenerateJobRequest,
    background_tasks: BackgroundTasks,
    x_factory_key: Optional[str] = Header(default=None),
) -> GenerateJobResponse:
    _verify_api_key(x_factory_key)
    job_id = req.job_id or str(uuid4())

    if not req.skip_upload and config.has_supabase:
        uploader = SupabaseUploader(config)
        uploader.create_job(req.premise, job_id=job_id)

    _JOB_STATE[job_id] = JobStatusResponse(
        job_id=job_id,
        status="RUNNING",
        stage="Queued for Story Factory worker",
    )

    background_tasks.add_task(_execute_job, job_id, req)

    return GenerateJobResponse(
        job_id=job_id,
        status="RUNNING",
        premise=req.premise,
        message="Story Factory job started. Poll /jobs/{job_id} or Supabase generation_jobs.",
    )


@app.get("/jobs/{job_id}", response_model=JobStatusResponse)
async def get_job_status(
    job_id: str,
    x_factory_key: Optional[str] = Header(default=None),
) -> JobStatusResponse:
    _verify_api_key(x_factory_key)
    if job_id in _JOB_STATE:
        return _JOB_STATE[job_id]

    if config.has_supabase:
        try:
            uploader = SupabaseUploader(config)
            res = (
                uploader.client.table("generation_jobs")
                .select("id, status, story_id, error_log, cost_usd")
                .eq("id", job_id)
                .maybe_single()
                .execute()
            )
            if res.data:
                row = res.data
                return JobStatusResponse(
                    job_id=row["id"],
                    status=row["status"],
                    stage=row["status"],
                    story_id=row.get("story_id"),
                    cost_usd=float(row.get("cost_usd") or 0.0),
                    error_log=row.get("error_log"),
                )
        except Exception as exc:
            logger.warning("Failed to fetch generation_jobs row %s: %s", job_id, exc)

    raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
