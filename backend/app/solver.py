"""Solver skeleton for the fatigue life estimation service."""
from __future__ import annotations

from dataclasses import dataclass
from math import log

from .schemas import FatigueRequest, FatigueResponse

DEFAULT_B = -0.09
DEFAULT_C = -0.56
DEFAULT_SIGMA_MULTIPLIER = 1.5
DEFAULT_EPSILON_FACTOR = 0.59


@dataclass(slots=True)
class UniversalSlopesParameters:
    """Container for derived Universal Slopes coefficients."""

    sigma_f_prime: float
    epsilon_f_prime: float
    b: float
    c: float


def derive_universal_slopes(request: FatigueRequest) -> UniversalSlopesParameters:
    """Compute Universal Slopes coefficients with optional overrides."""
    overrides = request.overrides
    su = request.ultimate_tensile_strength
    reduction_of_area = float(request.reduction_of_area)

    sigma_f_prime = overrides.sigma_f_prime or DEFAULT_SIGMA_MULTIPLIER * su

    fracture_ductility = log(1.0 / (1.0 - reduction_of_area))
    epsilon_f_prime = overrides.epsilon_f_prime or DEFAULT_EPSILON_FACTOR * fracture_ductility

    b = overrides.b or DEFAULT_B
    c = overrides.c or DEFAULT_C

    return UniversalSlopesParameters(
        sigma_f_prime=sigma_f_prime,
        epsilon_f_prime=epsilon_f_prime,
        b=b,
        c=c,
    )


def solve_morrow(request: FatigueRequest) -> FatigueResponse:
    """Stub for the Morrow strain-life solver."""
    params = derive_universal_slopes(request)

    return FatigueResponse(
        cycles_to_failure=None,
        sigma_f_prime=params.sigma_f_prime,
        epsilon_f_prime=params.epsilon_f_prime,
        b=params.b,
        c=params.c,
        note=(
            "Morrow solver placeholder. Numerical solution for N_f will be added "
            "in a subsequent iteration."
        ),
    )
