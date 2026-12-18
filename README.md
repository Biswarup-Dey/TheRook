# TheRook ♜

A chess analysis playground that is legally required to roast questionable moves.

## Free hosting architecture

The entire application is hosted as static files on GitHub Pages. There is no Flask server or paid backend.

- **Python in the browser:** Pyodide runs `python/review.py` through WebAssembly. It classifies engine evaluation swings and generates move-by-move commentary.
- **Stockfish:** Stockfish 19 Lite runs in a browser Web Worker using WebAssembly.
- **HTML, CSS and JavaScript:** interface, board rendering, engine worker orchestration, and local interaction.
- **Local browser storage:** planned for saved games and progress. No online account or cloud sync is required.

## Analysis

The Analyse My Crimes page accepts PGN uploads or pasted PGN. Stockfish evaluates every position, including the final position, and Python reviews the evaluation change from each player's perspective. Commentary distinguishes rook sacrifices, rook blunders, queen blunders, general blunders and mistakes.

The Python module is `python/review.py`. Pyodide is loaded from its public CDN; Stockfish is loaded from jsDelivr. These are free public dependencies, not paid hosting services.

## Run locally

Because this is a static site, serve the repository root with any local static HTTP server. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Do not open the HTML file directly from disk: browser workers and module fetches need an HTTP origin.

## Hosting

Enable GitHub Pages for the `main` branch (root). GitHub Pages serves the frontend and Python source files; Pyodide executes the Python code inside each visitor's browser. The visitor's device performs the engine calculations.

No Flask backend, Render service, paid database or server-side account system is required.

## Limitations

- Analysis speed depends on the visitor's device.
- Pyodide and Stockfish must be downloaded on first use and require an internet connection.
- Local saves are tied to the browser/device. Export/import can be added for moving games between devices.
- GitHub Pages is static hosting, so online multiplayer, shared accounts and cross-device cloud sync are outside this architecture.
