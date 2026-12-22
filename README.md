# TheRook ♜

**Live website:** https://biswarup-dey.github.io/TheRook/  
[Open TheRook](https://biswarup-dey.github.io/TheRook/)

A chess analysis playground that is legally required to roast questionable moves.

## Free GitHub Pages architecture

The entire app is hosted as static files on GitHub Pages. No paid backend or server is required.

- **Python in the browser:** Pyodide runs `python/review.py` using WebAssembly. Python + python-chess parse PGNs, create FEN positions, and classify move-quality changes.
- **Stockfish:** Stockfish 19 Lite single-threaded runs in a browser Web Worker using WebAssembly.
- **HTML/CSS/JavaScript:** the interface, chessboard rendering, and browser engine-worker orchestration.
- **Local browser storage:** intended for saved games and progress; no online account or cloud sync is required.

## Analyse My Crimes

The analysis page accepts PGN uploads or pasted PGN. Python parses the game and builds every position. Stockfish evaluates every position, including the final one. Python then compares the evaluation before and after each move from the moving player's perspective and generates move-by-move commentary for rook sacrifices, rook blunders, queen blunders, general blunders and mistakes.

The Python source is `python/review.py`. Pyodide and python-chess are loaded on demand from public package CDNs. Stockfish is also loaded on demand from jsDelivr. These are free public dependencies, not paid hosting services.

## Run locally

Serve the repository root with any local static HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`. Do not open HTML files directly from disk: browser workers and Python package fetches need an HTTP origin.

## Hosting

Enable GitHub Pages for the `main` branch (root). GitHub Pages serves the static files; Pyodide executes Python in each visitor's browser, and Stockfish calculates positions on that visitor's device.

## Copyright and permissions

TheRook is free to play. You are welcome to share the official website link and view the public repository. Reusing, modifying, independently hosting, or republishing original TheRook source code or assets requires prior written permission.

This repository does not grant an open-source licence. Because it is public, GitHub still allows viewing and forking through its platform features; the copyright notice does not disable those features or override GitHub's Terms of Service. Third-party components remain under their own licences.

Read [COPYRIGHT.md](COPYRIGHT.md) for the full notice and permission details.

## Limitations

- First use downloads Pyodide, python-chess and the Stockfish engine; an internet connection is required.
- Analysis speed depends on the visitor's device.
- Local saves are tied to the browser/device. Export/import can be added for moving games between devices.
- GitHub Pages is static hosting, so online multiplayer, shared accounts and cross-device cloud sync are not included.
