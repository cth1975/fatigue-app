Universal Slopes (with Morrow Correction) — Full-Stack Web App Build Plan (v1.0)

Audience: engineers and code agents. Goal: ship a usable strain‑life fatigue tool using Universal Slopes estimates with Morrow mean‑stress correction, then iterate to a full featured app and API.

⸻

0) Scope & Outcomes

What we’re building
	•	A web app (React front‑end) that calls a Python API (FastAPI) to compute low‑cycle/high‑cycle fatigue life using the strain‑life method with Universal Slopes parameter estimation and Morrow mean‑stress correction.
	•	Single‑point calculators (deterministic) + variable‑amplitude life via rainflow + Miner’s rule.
	•	Shareable reports, material library, unit handling, and a stable public API for future programmatic use.

Phase outcomes (high level)
	•	Phase 1: Core calculator (single input), Morrow correction, Universal Slopes parameter generation, minimal UI, OpenAPI docs.
	•	Phase 2: Variable amplitude (time series import, rainflow, Miner), charts, CSV I/O.
	•	Phase 3: Materials & units, persistence, auth, versioned API.
	•	Phase 4: Validation suite, CI/CD, containerized deploy.
	•	Phase 5+: Advanced corrections (SWT, Goodman/Gerber), notch support (Neuber), batch jobs, sensitivity, reporting, and admin features.

⸻

1) Method Summary (for implementation)

1.1 Strain–Life Framework (Coffin–Manson + Basquin)

Total strain amplitude \varepsilon_a:
\varepsilon_a = \varepsilon_{e,a} + \varepsilon_{p,a} = \frac{\sigma_a}{E} + \varepsilon_f’ (2N_f)^c\,.
Elastic (Basquin) relation:
\sigma_a = \sigma_f’ (2N_f)^b\,.
Combine for zero mean stress:
\varepsilon_a = \frac{\sigma_f’}{E}(2N_f)^b + \varepsilon_f’ (2N_f)^c\,.

1.2 Morrow Mean‑Stress Correction (strain–life)

Morrow modifies the elastic term to account for stress mean \sigma_m:
\varepsilon_a = \frac{\sigma_f’ - \sigma_m}{E}(2N_f)^b + \varepsilon_f’(2N_f)^c\,.
	•	\sigma_m = (\sigma_{max}+\sigma_{min})/2 or from load history segment.
	•	If using stress‑controlled inputs, compute \varepsilon_a via Hooke (or Ramberg–Osgood if cyclic curve known). In strain‑controlled inputs, \varepsilon_a is given.
	•	Solve for N_f via one‑dimensional root find (Brent) on g(N_f) = \text{RHS} - \varepsilon_a.

1.3 Universal Slopes Parameter Estimation

Classic engineering estimates (defaults, editable):
	•	b \approx -0.09 (Basquin exponent, metals)
	•	c \approx -0.56 (Coffin–Manson exponent, metals)
	•	\sigma_f’ \approx 1.5\, S_u (fatigue strength coef. from ultimate tensile strength)
	•	\varepsilon_f’ \approx 0.59\, \varepsilon_f where fracture ductility \varepsilon_f can be estimated from reduction of area RA as \varepsilon_f \approx \ln\!\big(\tfrac{1}{1-RA}\big) with RA in true fraction (e.g., 0.45 for 45%).

Notes:
	•	These are rule‑of‑thumb “Universal Slopes” values. The app should (a) show the defaults, (b) allow overrides, and (c) save the chosen values with the job/material.
	•	Later phases will support alternative correlations (e.g., Muralidharan–Manson) and per‑material calibrated constants.

1.4 Variable Amplitude & Damage
	•	Cycle counting: ASTM E1049 rainflow on stress or strain.
	•	For each cycle i: compute \varepsilon_{a,i}, \sigma_{m,i}, solve N_{f,i} with Morrow.
	•	Miner’s rule: D = \sum_i n_i/N_{f,i}. Failure when D\ge 1. Track usage to predicted failure.

1.5 Optional (later)
	•	Alternative mean‑stress corrections: Goodman, Gerber, SWT (max stress × strain amplitude), Walker.
	•	Notch effects: Neuber or Glinka to estimate local (\sigma,\varepsilon) from nominal + K_t, cyclic Ramberg–Osgood.
	•	Temperature, surface finish, size, reliability modifiers as multiplicative knock‑downs.

⸻

2) Functional Requirements

2.1 Inputs (single‑point)
	•	Material basics: S_u (UTS), reduction of area RA (%) or true fracture ductility \varepsilon_f, Elastic modulus E, Poisson’s ratio (optional), temperature (optional).
	•	Universal Slopes overrides: \sigma_f’, \varepsilon_f’, b, c.
	•	Load case type: strain‑controlled (\varepsilon_a, \sigma_m optional) or stress‑controlled (\sigma_{max}, \sigma_{min}) with transformation to \varepsilon_a via Hooke or cyclic RO.
	•	Safety factor on life or on strain/stress (choose convention), target life (cycles) optional.
	•	Units selector: metric/US with explicit unit labels.

2.2 Outputs (single‑point)
	•	Predicted cycles to failure N_f.
	•	Decomposition: elastic term, plastic term contributions; sensitivity to \sigma_m.
	•	Diagnostic plots: \varepsilon–N curve, point marker; optionally \sigma–N from Basquin.
	•	Echo of derived parameters: \sigma_f’, \varepsilon_f’, b, c.

2.3 Variable‑Amplitude Job
	•	CSV/JSON import: time, stress/strain; or range‑pair list (rainflow bins).
	•	Pre‑processing: detrend, mean extraction per cycle, rainflow parameters, binning.
	•	Outputs: Miner damage timeline, damage histogram vs range, predicted life to D=1, remaining life at checkpoints.
	•	Plots: rainflow matrix, damage vs time, cumulative usage, cycle ranges.

2.4 Materials Library
	•	CRUD materials with canonical properties + provenance (source, date, temperature). Tag by alloy, condition, and heat‑treat.
	•	Store both measured constants and estimated (Universal Slopes) constants; flag which were used.

2.5 Reporting & Export
	•	Export job JSON (raw + derived), CSV of cycle table, and PDF/HTML report (inputs, methods, plots, results, assumptions).
	•	Version stamp (method version, correction model, library version).

2.6 API Requirements
	•	REST (JSON) with OpenAPI schema and examples.
	•	Deterministic, pure functions usable without session. Idempotent reads; computation endpoints are POST with full payload.
	•	Stable v1 path; response contains method metadata.

⸻

3) Non‑Functional Requirements
	•	Accuracy: numerical solver tolerance 1e‑8 relative on g(N_f). Guardrails on domain (e.g., N_f\in[1, 1e12]).
	•	Units: explicit conversions, store internally in SI.
	•	Performance: single‑point < 5 ms; 1e6 cycles rainflow+life < 5–10 s with vectorization and numba (later).
	•	Reliability: full unit test coverage on core formulas (>95%).
	•	Security: input validation, rate limiting, CORS config, JWT auth for user accounts (later phase).
	•	Reproducibility: pin dependencies, deterministic numerics; record random seeds (if any).

⸻

4) System Architecture

4.1 Tech Stack
	•	Frontend: Next.js (React), TypeScript, Tailwind + shadcn/ui, Recharts/Plotly for charts.
	•	Backend: Python 3.11+, FastAPI, Pydantic, Uvicorn, NumPy, SciPy (brentq), pandas. Optional: numba.
	•	Persistence: Phase 1 none; Phase 3 SQLite → Postgres.
	•	Auth: Phase 3 JWT with OAuth2 password flow; later SSO.
	•	Packaging: Docker (multi‑stage), docker‑compose for local; CI builds container image.
	•	Docs: OpenAPI auto (FastAPI), typedoc for FE, MkDocs for method notes.

4.2 Module Layout (Backend)

backend/
  app.py                 # FastAPI init
  api/
    v1/
      routes_calc.py     # compute endpoints
      routes_materials.py
      routes_jobs.py
  core/
    units.py
    validators.py
    errors.py
  fatigue/
    universal_slopes.py  # parameter estimation
    morrow.py            # corrected strain-life solver
    rainflow.py          # ASTM E1049 implementation
    miners.py            # damage accumulation
    ramberg_osgood.py    # optional cyclic curve
  models/
    schemas.py           # Pydantic request/response
    material.py
    job.py
  services/
    materials_svc.py
    calc_svc.py
  utils/
    logging.py
  tests/
    test_morrow.py
    test_universal_slopes.py
    test_rainflow.py

4.3 Module Layout (Frontend)

frontend/
  app/
    page.tsx            # dashboard
    calc/
      page.tsx          # single-point calc
    variable/
      page.tsx          # variable-amplitude job
    materials/
      page.tsx
    jobs/[id]/page.tsx
  components/
    Forms/*
    Charts/*
    Tables/*
  lib/api.ts            # typed API client
  lib/units.ts          # FE unit helpers


⸻

5) API Design (v1)

5.1 Schemas (Pydantic, JSON)

Material

{
  "name": "AISI 4140 Q&T",
  "E": {"value": 210e9, "unit": "Pa"},
  "Su": {"value": 980e6, "unit": "Pa"},
  "RA": 0.45,
  "nu": 0.3,
  "source": "datasheet",
  "constants": {
    "sigma_f_prime": null,
    "epsilon_f_prime": null,
    "b": null,
    "c": null,
    "estimator": "universal_slopes"
  }
}

Single‑point calculation request

{
  "material": {"E": {"value": 210e9, "unit": "Pa"}, "Su": {"value": 980e6, "unit": "Pa"}, "RA": 0.45},
  "overrides": {"b": -0.09, "c": -0.56},
  "input_mode": "strain_controlled",
  "epsilon_a": 0.0035,
  "sigma_m": 120e6,
  "safety_factor_on_life": 1.0,
  "units": "SI"
}

Response

{
  "Nf": 2.7e5,
  "sigma_f_prime": 1.47e9,
  "epsilon_f_prime": 0.32,
  "b": -0.09,
  "c": -0.56,
  "method": {"mean_stress": "morrow", "estimator": "universal_slopes", "version": "1.0.0"},
  "diagnostics": {"elastic_term": 0.0021, "plastic_term": 0.0014}
}

Variable‑amplitude request (rainflow input)

{
  "material": {"E": {"value": 210e9, "unit": "Pa"}, "Su": {"value": 980e6, "unit": "Pa"}, "RA": 0.45},
  "series": {"type": "stress_time", "unit": "Pa", "values": [[0,0],[0.01,200e6],[0.02,-50e6], ...]},
  "preprocess": {"detrend": false, "window": null},
  "rainflow": {"bin_width": 5e6, "count_half_cycles": true},
  "mean_stress": "morrow",
  "safety_factor_on_life": 1.0
}

Response (abridged)

{
  "damage": 0.37,
  "Nf_pred": 1.8e6,
  "cycles": [
    {"range": 150e6, "mean": 75e6, "count": 230, "epsilon_a": 0.0007, "Nf_i": 2.1e6, "d_i": 0.00011},
    ...
  ],
  "plots": {"rainflow_hist": "url-or-data", "damage_timeline": "url-or-data"}
}

5.2 Endpoints
	•	POST /api/v1/calc/strainlife — single‑point (returns Nf, diagnostics)
	•	POST /api/v1/calc/variable — variable‑amplitude life (rainflow+Miner)
	•	POST /api/v1/materials | GET/PUT/DELETE /api/v1/materials/{id}
	•	GET /api/v1/units — supported units and symbols
	•	GET /api/v1/health — liveness
	•	GET /api/v1/version — backend version, method versions

5.3 OpenAPI
	•	Auto‑generated by FastAPI with full examples and JSON Schemas.
	•	Provide a downloadable openapi.json for other codes to consume.

⸻

6) Front‑End UX

6.1 Pages
	•	Calculator (single‑point): form for material (pick or enter), input mode switch (stress/strain), mean stress field, results card, live plot of \varepsilon–N.
	•	Variable Amplitude: file upload (CSV), preview table, parameters (rainflow bin width, detrend), run button, plots (histograms, damage timeline), results summary.
	•	Materials: table with search/filter, drawer to create/edit, auto‑estimate constants, “promote to material” from ad‑hoc inputs.
	•	Jobs: list saved runs; clicking opens results + report export.

6.2 Validation & UX details
	•	Unit badges on every numeric input; hover shows base SI.
	•	Inline warnings when inputs are out of plausible bounds (e.g., negative RA, |b| too large).
	•	Presets for common alloys; “override constants” toggle expands fields.

⸻

7) Algorithms & Numerics (implementation notes)

7.1 Solving for N_f
	•	Define x = \log_{10}(2N_f) to improve conditioning; root find in [\log_{10}(2), \log_{10}(2\times10^{12})].
	•	Brent’s method on g(x) = (\sigma_f’ - \sigma_m)/E\,10^{b x} + \varepsilon_f’\,10^{c x} - \varepsilon_a.
	•	Recover N_f = 10^x/2. If multiple roots (rare), choose the physically consistent (positive) one.

7.2 Rainflow
	•	Implement ASTM E1049 four‑point algorithm. Provide both cycle list and binned histogram. Ensure half‑cycle handling is explicit.

7.3 Units
	•	Central units.py with pint or hand‑rolled converters. Store SI internally; convert at I/O boundaries. Never mix unit systems internally.

7.4 Guardrails
	•	Check for \sigma_f’ - \sigma_m \le 0 leading to no elastic life contribution; in that case rely on plastic term only (still solvable).
	•	Clamp exponents to sane ranges unless explicitly overridden (e.g., -0.02 > b > -0.2, -0.3 > c > -1.0).

⸻

8) Data Model (Phase 3+)
	•	Material: id, name, E, Su, RA, nu, temperature, constants (sigma_f’, epsilon_f’, b, c), source, tags, created_at, updated_at.
	•	Job: id, user_id, type (single/variable), input payload (JSON), outputs (JSON), plots (blobs/paths), method meta, created_at.
	•	User: id, email, hashed_pw (or external), role.

⸻

9) Validation & Testing
	•	Analytic checks: zero mean stress should match classic strain–life. Increasing \sigma_m should reduce life (tension) and increase life (compression).
	•	Unit tests: universal_slopes, morrow solver monotonicity, rainflow tally invariants, units conversion round‑trip, OpenAPI schema.
	•	Golden cases: small set of textbook‑like examples with expected N_f (within tolerance).

⸻

10) Build & Deploy

10.1 Local Dev
	•	docker-compose up spins FE at http://localhost:3000 and BE at http://localhost:8000.
	•	.env for FE (API base URL) and BE (DB URL when present, CORS origins).

10.2 CI/CD
	•	GitHub Actions: lint (ruff, mypy), tests (pytest), build images, push to registry, deploy to staging.
	•	Staging deploy on Fly.io/Render/Heroku (easy) or ECS/Fargate. Add HTTPS, logging, metrics.

10.3 Observability
	•	Structured logs (JSON). Prometheus metrics (req/sec, p95 latency, error rate). Health endpoints.

⸻

11) Phase Plan (with deliverables)

Phase 1 — Core Calculator (2–4 days of focused engineering)

Deliverables
	•	Backend: POST /calc/strainlife implements Universal Slopes + Morrow, unit‑tested.
	•	Frontend: single‑point calculator page with live chart and results card.
	•	OpenAPI with examples; minimal error handling & validation.
	•	Dockerized dev; README with run instructions.

Tasks (backend)
	1.	Pydantic schemas for inputs/outputs; SI internal.
	2.	Universal Slopes estimator from {Su, RA} → {sigma_f’, epsilon_f’, b, c} with overrides.
	3.	Morrow solver (Brent) + diagnostics; unit tests.
	4.	Wire FastAPI route; add CORS; OpenAPI examples.

Tasks (frontend)
	1.	Form with unit toggles, material quick entry.
	2.	Submit to API, show Nf and diagnostics.
	3.	Plot \varepsilon–N curve (log‑log) with point.

Phase 2 — Variable Amplitude (rainflow + Miner) (1–2 weeks)

Deliverables
	•	CSV upload, parsing, preview.
	•	Rainflow on stress or strain series; per‑cycle life with Morrow; Miner damage and life.
	•	Damage timeline & histogram plots; CSV export.

Tasks
	1.	Implement rainflow per ASTM E1049; unit tests on stock sequences.
	2.	Cycle loop with vectorized solver (batch Brent or piecewise approximations).
	3.	Miner accumulation; early‑stop when D≥1; summary stats.
	4.	FE pages and charts; file export.

Phase 3 — Materials, Units, Persistence, Auth (1–2 weeks)

Deliverables
	•	Materials library with CRUD; unit handling front‑to‑back; SQLite persistence; basic auth.
	•	Versioned API v1; job save/load; report export (HTML/PDF).

Tasks
	1.	DB models & migrations; materials service; jobs table.
	2.	FE materials pages; “estimate constants” button.
	3.	Units audit and conversions; end‑to‑end tests.
	4.	Simple auth (JWT), role: user/admin; CORS allowlist.

Phase 4 — Quality, CI/CD, Deploy (1 week)

Deliverables
	•	95% coverage on core numerics; property‑based tests on solver.
	•	GitHub Actions CI; staging deploy; smoke tests; performance baselines.

Tasks
	1.	Add hypothesis tests for solver monotonicity & robustness.
	2.	Benchmarks for 1e6 cycles; optimize (numba) if needed.
	3.	Container hardening; resource limits; observability.

Phase 5 — Advanced Engineering Features (ongoing)

Options to prioritize with users:
	•	Alternative mean‑stress corrections (Goodman, Gerber, SWT, Walker).
	•	Notch/strain concentration (Neuber), cyclic Ramberg–Osgood input.
	•	Modifiers: temperature, surface finish, size, reliability.
	•	Batch jobs & API async polling; job queue (RQ/Celery) for large files.
	•	Sensitivity sweeps and param studies (b, c, \sigma_m, RA).
	•	Multiaxial extensions (critical plane) — separate roadmap.

⸻

12) File Formats
	•	CSV stress‑time: time,stress_Pa (header required). SI preferred; units specified in upload dialog.
	•	CSV strain‑time: time,strain (dimensionless).
	•	Cycle table CSV (export): range,mean,count,epsilon_a,Nf_i,d_i.
	•	Job JSON: full payload + outputs + plots URIs; schema versioned.

⸻

13) Risks & Mitigations
	•	Parameter uncertainty: defaults are coarse. Mitigation: make constants editable; allow saving calibrated sets.
	•	Mean stress sign mistakes: clear sign conventions and UI hints; unit tests on tension vs compression.
	•	Performance on large histories: vectorize; optional bin‑wise approximation; numba.
	•	Units confusion: explicit badges and conversions at boundaries; round‑trip tests.

⸻

14) Acceptance Criteria (Phase 1)
	1.	Given {Su, RA, E} and {\varepsilon_a, \sigma_m}, the API returns N_f matching internal unit‑tested references within 1%.
	2.	OpenAPI docs render with working Try‑It.
	3.	FE lets a user compute and visualize a single case in <10s end‑to‑end.

⸻

15) Next Steps (for the code agent)
	•	Scaffold repo with frontend/ and backend/ folders and Docker.
	•	Implement Phase 1 backend numerics + tests.
	•	Build FE calculator page and wire to API.
	•	Add three golden test cases in tests/data/ and lock expected answers.
	•	Ship Phase 1; collect feedback; move to Phase 2.

⸻

Appendix A — Pseudocode (core Morrow solver)

# inputs: E, Su, RA, overrides {b, c, sigma_f_prime, epsilon_f_prime},
#         epsilon_a (or sigma_max/min -> epsilon_a), sigma_m

# Universal Slopes defaults
b = overrides.get('b', -0.09)
c = overrides.get('c', -0.56)
sigma_f_prime = overrides.get('sigma_f_prime', 1.5 * Su)
# fracture ductility from RA (fraction)
epsilon_f = math.log(1.0 / (1.0 - RA))
epsilon_f_prime = overrides.get('epsilon_f_prime', 0.59 * epsilon_f)

# root on x = log10(2*Nf)
def g(x):
    term_elastic = (sigma_f_prime - sigma_m) / E * (10 ** (b * x))
    term_plastic = epsilon_f_prime * (10 ** (c * x))
    return term_elastic + term_plastic - epsilon_a

x = brentq(g, a=0.0, b=12.0)  # 2..2*10^12 cycles envelope
Nf = (10 ** x) / 2.0

Appendix B — CSV rainflow skeleton

# expects array of stress or strain; returns list of (range, mean, count)
cycles = rainflow(astm_e1049_series)
D = 0.0
for r, m, n in cycles:
    epsilon_a_i = to_strain_amplitude(r, E, ramberg_osgood=None)
    Nf_i = solve_morrow(E, Su, RA, overrides, epsilon_a_i, sigma_m=m)
    D += n / Nf_i


⸻

Owner: Chris (product + method)  •  Tech Lead: TBD  •  Status: Draft v1.0