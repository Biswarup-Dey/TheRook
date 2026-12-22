# TheRook ♜

A chess analysis playground that is legally required to roast questionable moves.

## Free GitHub Pages architecture

The entire app is hosted as static files on GitHub Pages. No paid backend or server is required.

- **Python in the browser:** Pyodide runs `python/review.py` using WebAssembly. `python-chess` replays the supplied moves from the game's starting FEN and classifies move-quality changes.
- **Stockfish:** Stockfish 19 Lite single-threaded runs in a browser Web Worker using WebAssembly.
- **HTML/CSS/JavaScript:** the interface, chessboard rendering, and browser engine-worker orchestration.
- **No account or backend:** analysis runs on the visitor's device. Public game imports retrieve public PGNs from Chess.com or Lichess; no login token is requested.

## Analyse My Crimes

The analysis page accepts PGN uploads or pasted PGN. Python parses the game and builds every position. Stockfish evaluates every position, including the final one. Python then compares the evaluation before and after each move from the moving player's perspective and generates move-by-move commentary for rook sacrifices, rook blunders, queen blunders, general blunders and mistakes.

The Python source is `python/review.py`. Pyodide and python-chess are loaded on demand from public package CDNs. Stockfish's JavaScript and WASM files are bundled under `Assets/stockfish/` and loaded locally by the browser worker. These are free public dependencies, not paid hosting services.

## Run locally

Serve the repository root with any local static HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Do not open HTML files directly from disk: browser workers and Python package fetches need an HTTP origin.

## Hosting

Enable GitHub Pages for the `main` branch (root). GitHub Pages serves the static files; Pyodide executes Python in each visitor's browser, and Stockfish calculates positions on that visitor's device.

## Limitations

- First use downloads Pyodide, python-chess and the Stockfish engine; an internet connection is required.
- Analysis speed depends on the visitor's device.
- Imported Chess.com and Lichess games must be publicly accessible; private games cannot be fetched by username.
- GitHub Pages is static hosting, so online multiplayer, shared accounts and cross-device cloud sync are not included.
- The project is free to use. If TheRook is useful to you, please consider starring the GitHub repository.
