# TheRook ♜

A chess analysis playground that is legally required to roast questionable moves.

## Stack

- **Python / Flask** — API, PGN parsing, legal move validation, variation move validation, and Stockfish analysis.
- **python-chess** — chess rules, PGN handling, FEN positions, and UCI engine communication.
- **Stockfish** — engine evaluations, run by the Python server.
- **HTML, CSS and JavaScript** — browser interface and board interaction.

## Python API

The backend lives in `backend/`.

### Run locally

1. Install Python 3.11+ and Stockfish.
2. From the repository root, create and activate a virtual environment.
3. Install dependencies:

```bash
python -m venv .venv
# Windows PowerShell:
.venv\\Scripts\\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate
pip install -r backend/requirements.txt
```

4. Set `STOCKFISH_PATH` if the Stockfish executable is not on PATH.
5. Start the API:

```bash
python backend/app.py
```

The API runs at `http://localhost:5000`.

### Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API and Stockfish status |
| POST | `/api/games/parse` | Parse PGN into headers, moves and FEN positions |
| POST | `/api/games/branch` | Validate a move from a supplied FEN and return the resulting position |
| POST | `/api/games/analyse` | Analyse the PGN with Stockfish |

Example request body:

```json
{"pgn":"1. e4 e5 2. Nf3 Nc6 *"}
```

Analysis accepts an optional depth from 8 to 18.

## Deployment

The root `render.yaml` describes a Docker-based Render web service. It installs Python dependencies and Stockfish. After deploying the backend, configure the frontend to use its public API URL and set `FRONTEND_ORIGIN` to the deployed frontend origin.

**Important:** GitHub Pages only hosts static files. It cannot execute Flask. The existing Pages interface remains a static frontend; the Python API must be deployed separately and the interface must be connected to that API before the live Pages site uses server-side Python.

## Project status

The Python API foundation is being introduced on the `python-backend` branch so the current live site is not broken during migration.
