import io
import os
import shutil
from typing import Any

import chess
import chess.pgn
import chess.engine
from flask import Flask, jsonify, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 1_000_000

MAX_PGN_LENGTH = 100_000
MAX_PLIES = 500
MAX_DEPTH = 18


@app.after_request
def add_cors_headers(response):
    # Restrict this to your deployed frontend origin in production.
    allowed = os.getenv("FRONTEND_ORIGIN", "*")
    response.headers["Access-Control-Allow-Origin"] = allowed
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


def read_pgn(payload: dict[str, Any]):
    pgn_text = payload.get("pgn", "")
    if not isinstance(pgn_text, str) or not pgn_text.strip():
        raise ValueError("Send a PGN string in the 'pgn' field.")
    if len(pgn_text) > MAX_PGN_LENGTH:
        raise ValueError("That PGN is too large. Maximum size is 100 KB.")

    game = chess.pgn.read_game(io.StringIO(pgn_text))
    if game is None:
        raise ValueError("No chess game was found in that PGN.")
    if game.errors:
        details = "; ".join(str(error) for error in game.errors[:3])
        raise ValueError("The PGN contains errors: " + details)

    board = game.board()
    moves = []
    positions = [{"fen": board.fen(), "turn": "white"}]
    for move in game.mainline_moves():
        if len(moves) >= MAX_PLIES:
            raise ValueError(f"Games are limited to {MAX_PLIES} half-moves.")
        san = board.san(move)
        moves.append({
            "san": san,
            "uci": move.uci(),
            "from": chess.square_name(move.from_square),
            "to": chess.square_name(move.to_square),
        })
        board.push(move)
        positions.append({
            "fen": board.fen(),
            "turn": "white" if board.turn == chess.WHITE else "black",
        })

    if not moves:
        raise ValueError("The PGN has no moves to analyse.")
    return game, moves, positions


def engine_path():
    configured = os.getenv("STOCKFISH_PATH")
    return configured or shutil.which("stockfish")


@app.get("/api/health")
def health():
    path = engine_path()
    return jsonify({
        "status": "ok",
        "service": "TheRook Python Chess API",
        "stockfish_available": bool(path and os.path.exists(path)),
    })


@app.post("/api/games/parse")
def parse_game():
    try:
        game, moves, positions = read_pgn(request.get_json(silent=True) or {})
        return jsonify({
            "headers": dict(game.headers),
            "moves": moves,
            "positions": positions,
            "ply_count": len(moves),
        })
    except ValueError as error:
        return jsonify({"error": str(error)}), 400


@app.post("/api/games/branch")
def validate_branch_move():
    data = request.get_json(silent=True) or {}
    fen = data.get("fen", "")
    move_text = data.get("move", "")
    if not isinstance(fen, str) or not isinstance(move_text, str):
        return jsonify({"error": "Send a FEN and a move."}), 400
    try:
        board = chess.Board(fen)
        try:
            move = board.parse_san(move_text)
        except ValueError:
            move = chess.Move.from_uci(move_text)
            if move not in board.legal_moves:
                raise ValueError("That move is not legal in this position.")
        san = board.san(move)
        board.push(move)
        return jsonify({
            "san": san,
            "uci": move.uci(),
            "fen": board.fen(),
            "turn": "white" if board.turn == chess.WHITE else "black",
            "game_over": board.is_game_over(),
        })
    except (ValueError, chess.InvalidMoveError, chess.IllegalMoveError, chess.AmbiguousMoveError) as error:
        return jsonify({"error": str(error) or "Invalid chess position or move."}), 400


@app.post("/api/games/analyse")
def analyse_game():
    data = request.get_json(silent=True) or {}
    try:
        game, moves, positions = read_pgn(data)
    except ValueError as error:
        return jsonify({"error": str(error)}), 400

    path = engine_path()
    if not path or not os.path.exists(path):
        return jsonify({
            "error": "Stockfish is not installed on the Python server.",
            "hint": "Install Stockfish and set STOCKFISH_PATH to its executable.",
        }), 503

    try:
        depth = int(data.get("depth", 12))
    except (TypeError, ValueError):
        return jsonify({"error": "Depth must be a number."}), 400
    depth = max(8, min(depth, MAX_DEPTH))

    board = game.board()
    evaluations = []
    try:
        with chess.engine.SimpleEngine.popen_uci(path) as engine:
            for index, move in enumerate(game.mainline_moves()):
                info = engine.analyse(board, chess.engine.Limit(depth=depth))
                score = info["score"].pov(chess.WHITE)
                evaluations.append({
                    "ply": index,
                    "move": moves[index]["san"],
                    "best_move": board.san(info["pv"][0]) if info.get("pv") else None,
                    "evaluation_cp": score.score(mate_score=100000),
                    "mate": score.mate(),
                })
                board.push(move)
        swings = []
        for index in range(1, len(evaluations)):
            before = evaluations[index - 1]["evaluation_cp"]
            after = evaluations[index]["evaluation_cp"]
            if before is not None and after is not None and abs(after - before) >= 180:
                swings.append({
                    "ply": index,
                    "move": evaluations[index]["move"],
                    "swing_cp": after - before,
                })
        return jsonify({
            "depth": depth,
            "positions_checked": len(evaluations),
            "evaluations": evaluations,
            "large_swings": swings,
        })
    except (chess.engine.EngineError, OSError) as error:
        app.logger.exception("Stockfish analysis failed")
        return jsonify({"error": "Stockfish analysis failed: " + str(error)}), 500


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({"error": "Request too large. Please keep PGN uploads under 1 MB."}), 413


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
