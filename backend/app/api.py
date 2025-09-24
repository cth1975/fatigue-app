"""API router definitions for the fatigue backend."""
from fastapi import APIRouter

from .schemas import FatigueRequest, FatigueResponse
from .solver import solve_morrow

router = APIRouter(prefix="/api/v1", tags=["fatigue"])


@router.post("/fatigue", response_model=FatigueResponse)
def estimate_fatigue(payload: FatigueRequest) -> FatigueResponse:
    """Return fatigue life estimates for the supplied load case."""
    return solve_morrow(payload)
