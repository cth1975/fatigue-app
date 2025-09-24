"""FastAPI application entrypoint for the fatigue backend."""
from fastapi import FastAPI

app = FastAPI(title="Fatigue API")


@app.get("/health")
def health_check() -> dict[str, str]:
    """Simple health check endpoint."""
    return {"status": "ok"}
