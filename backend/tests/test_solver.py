"""Unit tests for the Morrow solver utilities."""
import math

from backend.app.schemas import FatigueRequest
from backend.app.solver import DEFAULT_B, DEFAULT_C, derive_universal_slopes, solve_morrow


def test_derive_universal_slopes_uses_defaults_when_no_overrides() -> None:
    request = FatigueRequest(
        ultimate_tensile_strength=900e6,
        reduction_of_area=0.45,
        elastic_modulus=210e9,
        strain_amplitude=0.002,
        mean_stress=0.0,
    )

    params = derive_universal_slopes(request)

    assert math.isclose(params.sigma_f_prime, 1.5 * request.ultimate_tensile_strength)
    fracture_ductility = math.log(1.0 / (1.0 - float(request.reduction_of_area)))
    assert math.isclose(params.epsilon_f_prime, 0.59 * fracture_ductility)
    assert params.b == DEFAULT_B
    assert params.c == DEFAULT_C


def test_solve_morrow_recovers_reference_cycles() -> None:
    su = 900e6
    reduction_of_area = 0.45
    elastic_modulus = 210e9
    mean_stress = 50e6
    target_cycles = 5.0e5

    sigma_f_prime = 1.5 * su
    epsilon_f_prime = 0.59 * math.log(1.0 / (1.0 - reduction_of_area))
    two_nf = 2.0 * target_cycles

    epsilon_a = (
        (sigma_f_prime - mean_stress) / elastic_modulus * (two_nf ** DEFAULT_B)
        + epsilon_f_prime * (two_nf ** DEFAULT_C)
    )

    request = FatigueRequest(
        ultimate_tensile_strength=su,
        reduction_of_area=reduction_of_area,
        elastic_modulus=elastic_modulus,
        strain_amplitude=epsilon_a,
        mean_stress=mean_stress,
    )

    response = solve_morrow(request)

    assert response.cycles_to_failure is not None
    assert math.isclose(response.cycles_to_failure, target_cycles, rel_tol=5e-3)
    assert response.note.lower().startswith("solved")


def test_solve_morrow_handles_excessive_mean_stress() -> None:
    request = FatigueRequest(
        ultimate_tensile_strength=900e6,
        reduction_of_area=0.45,
        elastic_modulus=210e9,
        strain_amplitude=0.001,
        mean_stress=2.0e9,  # exceeds default sigma_f_prime
    )

    response = solve_morrow(request)
    assert response.cycles_to_failure is None
    assert "could not" in response.note.lower()
