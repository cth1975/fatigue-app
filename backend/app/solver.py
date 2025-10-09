"""Solver implementations for the fatigue life estimation service."""
from __future__ import annotations

from dataclasses import dataclass
from math import log, pow
from typing import Callable

from .schemas import FatigueRequest, FatigueResponse

DEFAULT_B = -0.09
DEFAULT_C = -0.56
DEFAULT_SIGMA_MULTIPLIER = 1.5
DEFAULT_EPSILON_FACTOR = 0.59
MIN_LOG_CYCLES = -6.0  # log10(2 * Nf) lower scan bound (close to single reversal)
MAX_LOG_CYCLES = 12.0  # log10(2 * Nf) upper scan bound (≈2e12 cycles envelope)
SCAN_STEP = 0.5
ROOT_TOL = 1e-6
MAX_ITER = 200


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


def _pow10(exponent: float) -> float:
    """Return 10 ** exponent with clearer intent."""
    return pow(10.0, exponent)


def _scan_bracket(func: Callable[[float], float]) -> tuple[float, float]:
    """Find a bracket [x0, x1] where the function changes sign."""
    x0 = MIN_LOG_CYCLES
    f0 = func(x0)
    if f0 == 0.0:
        return x0, x0

    x = x0
    f_prev = f0
    while x <= MAX_LOG_CYCLES:
        x_next = x + SCAN_STEP
        f_next = func(x_next)
        if f_prev == 0.0:
            return x, x
        if f_prev * f_next <= 0:
            return x, x_next
        x, f_prev = x_next, f_next

    raise ValueError("Failed to bracket root within search envelope.")


def _bisect(func: Callable[[float], float], lower: float, upper: float) -> float:
    """Bisection root finder on the supplied bracket."""
    f_lower = func(lower)
    f_upper = func(upper)

    if f_lower == 0.0:
        return lower
    if f_upper == 0.0:
        return upper
    if f_lower * f_upper > 0:
        raise ValueError("Bisection requires a sign change across the bracket.")

    for _ in range(MAX_ITER):
        mid = 0.5 * (lower + upper)
        f_mid = func(mid)
        if abs(f_mid) < ROOT_TOL or abs(upper - lower) < ROOT_TOL:
            return mid
        if f_lower * f_mid < 0:
            upper, f_upper = mid, f_mid
        else:
            lower, f_lower = mid, f_mid

    return 0.5 * (lower + upper)


def _solve_cycles(request: FatigueRequest, params: UniversalSlopesParameters) -> float | None:
    """Solve for cycles to failure using Morrow correction."""
    epsilon_a = request.strain_amplitude
    sigma_m = request.mean_stress
    elastic_modulus = request.elastic_modulus

    effective_sigma = params.sigma_f_prime - sigma_m
    if effective_sigma <= 0:
        return None

    def g(log_cycles: float) -> float:
        elastic_term = (effective_sigma / elastic_modulus) * _pow10(params.b * log_cycles)
        plastic_term = params.epsilon_f_prime * _pow10(params.c * log_cycles)
        return elastic_term + plastic_term - epsilon_a

    try:
        lower, upper = _scan_bracket(g)
        root = _bisect(g, lower, upper)
    except ValueError:
        return None

    two_nf = _pow10(root)
    cycles = two_nf / 2.0
    return cycles


def solve_morrow(request: FatigueRequest) -> FatigueResponse:
    """Run the Morrow strain–life solver and package the response."""
    params = derive_universal_slopes(request)
    cycles = _solve_cycles(request, params)

    note = (
        "Solved via log-space bisection on 2*Nf." if cycles is not None else "Solver could not converge with supplied inputs."
    )

    return FatigueResponse(
        cycles_to_failure=cycles,
        sigma_f_prime=params.sigma_f_prime,
        epsilon_f_prime=params.epsilon_f_prime,
        b=params.b,
        c=params.c,
        note=note,
    )
