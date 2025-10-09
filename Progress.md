# Current Progress

_Last updated: 2025-09-23_

## Repository Snapshot
- **Frontend**: Vite + React + TypeScript scaffold in `frontend/`; `src/App.tsx` still renders placeholder UI awaiting real forms.
- **Backend**: FastAPI app now serves `/health` plus `/api/v1/fatigue` with a working Morrow solver. Universal Slopes coefficients and log-space bisection live in `backend/app/solver.py`.
- **Docker**: `docker-compose.yml` coordinates dev containers for backend (uvicorn reload) and frontend (Vite dev server). Individual Dockerfiles install dependencies and expose standard dev ports.
- **Tests**: Full backend suite (`PYTHONPATH=. pytest backend/tests`) now passes—HTTP tests run because `httpx` is installed, and solver tests cover defaults, accuracy (~0.5% tolerance), and error handling.
- **Dependencies**: Python packages tracked in `.venv`; `frontend/package-lock.json` recorded after `npm install`. Backend requirements include `httpx` for REST testing.

## Outstanding Work
1. Commit the scaffold + solver changes and push to GitHub once local permissions allow (`git add .`, `git commit`, `git push`).
2. Expand frontend UI beyond placeholder and wire API call flow.
3. Add fixtures in `tests/data/` for golden fatigue cases and broaden backend test coverage (edge cases, regression data).
4. Integrate frontend/backend via Docker dev workflow and explore CI automation in later phases.

## Suggested Next Actions
- Ensure port 8000 is free (stop existing servers or choose an alternate port) then run `uvicorn backend.app.main:app --host 127.0.0.1 --port 8000` for backend testing.
- Launch the UI with `npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173` in a separate terminal once the backend is running.
- After committing, consider seeding `tests/data/` with reference fatigue cases to lock solver expectations.
