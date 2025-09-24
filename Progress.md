# Current Progress

_Last updated: 2025-09-23_

## Repository Snapshot
- **Frontend**: Vite + React + TypeScript scaffold in `frontend/`; core entry `src/App.tsx` renders placeholder UI.
- **Backend**: FastAPI app with `/health` and `/api/v1/fatigue` endpoints. Universal Slopes parameter derivation and Morrow solver stub live in `backend/app`.
- **Docker**: `docker-compose.yml` coordinates dev containers for backend (uvicorn reload) and frontend (Vite dev server). Individual Dockerfiles install dependencies and expose standard dev ports.
- **Tests**: `backend/tests/test_api.py` covers health and fatigue stub response. Requires installing `backend/requirements.txt` before running.

## Outstanding Work
1. Implement the numerical Morrow solver to compute `cycles_to_failure`.
2. Add package installations (`pip install -r backend/requirements.txt`, `npm install`) or bake into Docker builds for CI parity.
3. Expand frontend UI beyond placeholder and wire API call flow.
4. Enrich test coverage for solver numerics and eventual frontend behavior (integration/e2e).

## Suggested Next Actions
- Run unit tests locally after dependencies are installed: `pytest backend/tests/test_api.py`.
- For dev containers: `docker compose -f docker/docker-compose.yml up` once dependencies are cached.
- After implementing solver logic, add fixtures in `tests/data/` and snapshot expected fatigue life outputs.
