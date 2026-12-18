/* TheRook Stockfish worker bootstrap.
   This file is hosted on the same origin as the GitHub Pages website,
   avoiding Blob workers. The engine and its WASM are loaded from jsDelivr. */
const STOCKFISH_BASE = "https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/";
self.Module = {
  locateFile: function (path) {
    return new URL(path, STOCKFISH_BASE).href;
  }
};
importScripts(STOCKFISH_BASE + "stockfish-19-lite-single.js");
