# Butler AI — Hotel Housekeeping Operations Board

Full-stack hotel housekeeping management system built with **FastAPI**, **SQLAlchemy**, **PostgreSQL / SQLite**, **Google Gemini AI (`gemini-3.5-flash-lite`)**, and **React + TypeScript + Tailwind CSS**.

## Live Links
- **Live App (Vercel):** `https://butler-ai-chi.vercel.app/`
- **API Docs (Render):** `https://butler-ai-backend.onrender.com/docs`

## Architecture & Decisions
- **Grouped Housekeeping Board:** Rooms (`101`–`110`) are grouped by `Dirty`, `Occupied`, and `Ready` with live counts, status filter tabs, and empty-filter states.
- **Enforced Room State Machine:** Manual actions strictly enforce `READY` $\rightarrow$ Check In $\rightarrow$ `OCCUPIED` $\rightarrow$ Check Out $\rightarrow$ `DIRTY` (+ auto-created `CHECKOUT_CLEANING` task) $\rightarrow$ Complete Task $\rightarrow$ `READY` (`409 Conflict` on invalid transitions).
- **Idempotent & Ordered Booking Events (`POST /api/rooms/events`):** Accepts Butler's payload format (`event_id`, `type`, `room`, `occurred_at`) as well as canonical field names, deduplicating `event_id`s and ignoring out-of-order events.
- **AI Guest Request Parsing with Fallback Queue:** Parses natural-language guest messages via `gemini-3.5-flash-lite` into structured tasks and notes, routing ambiguous or failed parses to `NEEDS_REVIEW` for manual staff resolution.

## Local Setup & Verification

### Backend
```bash
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
pytest -v
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run lint
npm run build
npm run dev
```

