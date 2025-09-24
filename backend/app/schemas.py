"""Pydantic models describing the fatigue computation payloads."""
from pydantic import BaseModel, Field, PositiveFloat, condecimal


class UniversalSlopesOverrides(BaseModel):
    """Optional overrides for Universal Slopes parameters."""

    sigma_f_prime: PositiveFloat | None = Field(
        default=None,
        description="Override for fatigue strength coefficient (sigma_f').",
    )
    epsilon_f_prime: PositiveFloat | None = Field(
        default=None,
        description="Override for fatigue ductility coefficient (epsilon_f').",
    )
    b: float | None = Field(
        default=None,
        description="Override for Basquin exponent b.",
    )
    c: float | None = Field(
        default=None,
        description="Override for Coffin-Manson exponent c.",
    )


class FatigueRequest(BaseModel):
    """Input payload for the fatigue life estimation endpoint."""

    ultimate_tensile_strength: PositiveFloat = Field(
        ..., description="Ultimate tensile strength S_u in Pa."
    )
    reduction_of_area: condecimal(gt=0, lt=1) = Field(
        ..., description="Reduction of area as a true fraction (0 < RA < 1)."
    )
    elastic_modulus: PositiveFloat = Field(..., description="Elastic modulus E in Pa.")
    strain_amplitude: PositiveFloat = Field(
        ..., description="Applied strain amplitude epsilon_a (dimensionless)."
    )
    mean_stress: float = Field(
        default=0.0,
        description="Mean stress sigma_m in Pa. Positive is tensile.",
    )
    overrides: UniversalSlopesOverrides = Field(
        default_factory=UniversalSlopesOverrides,
        description="Optional Universal Slopes overrides.",
    )


class FatigueResponse(BaseModel):
    """Response payload describing derived parameters and solver status."""

    cycles_to_failure: PositiveFloat | None = Field(
        default=None,
        description="Predicted cycles to failure N_f (not yet computed in stub).",
    )
    sigma_f_prime: PositiveFloat = Field(
        ..., description="Fatigue strength coefficient sigma_f'."
    )
    epsilon_f_prime: PositiveFloat = Field(
        ..., description="Fatigue ductility coefficient epsilon_f'."
    )
    b: float = Field(..., description="Basquin exponent b.")
    c: float = Field(..., description="Coffin-Manson exponent c.")
    note: str = Field(
        default="Solver stub pending full implementation.",
        description="Diagnostic message about solver state.",
    )
