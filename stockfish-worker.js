/* TheRook Stockfish 19 Lite single-threaded worker.
   Prefer the official upstream GitHub release; keep CDN mirrors as fallbacks.
   This worker file itself is served from the same origin as GitHub Pages. */
const STOCKFISH_SOURCES = [
  "https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/",
  "https://unpkg.com/stockfish@19.0.1/bin/",
  "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/"
];

let loaded = false;
let lastError = null;

for (const base of STOCKFISH_SOURCES) {
  self.Module = {
    locateFile: function (path) {
      return new URL(path, base).href;
    }
  };
  try {
    importScripts(base + "stockfish-19-lite-single.js");
    loaded = true;
    break;
  } catch (error) {
    lastError = error;
  }
}

if (!loaded) {
  throw new Error(
    "Could not download Stockfish from the official release or CDN mirrors. " +
    (lastError && lastError.message ? lastError.message : "Network request failed.")
  );
}
