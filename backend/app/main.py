"""FastAPI application entry point for the fatigue backend."""
from fastapi import FastAPI

from .api import router as api_router

app = FastAPI(
    title="Fatigue API",
    version="0.1.0",
    description="Strain-life fatigue calculations with Universal Slopes defaults.",
)

app.include_router(api_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "ok"}
