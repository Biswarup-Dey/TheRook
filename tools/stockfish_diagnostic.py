import chess
import chess.pgn
import json
import math
import re
import subprocess
import sys
from io import StringIO
from pathlib import Path
import importlib.util

PGN = "[Event \"Live Chess\"]\n[Site \"Chess.com\"]\n[Date \"2026.12.28\"]\n[Round \"-\"]\n[White \"LOKOU44\"]\n[Black \"Dimi_225\"]\n[Result \"0-1\"]\n[WhiteElo \"812\"]\n[BlackElo \"842\"]\n[TimeControl \"600\"]\n[Termination \"Dimi_225 won by checkmate\"]\n[ECO \"C28\"]\n\n1. e4 e5 2. Nc3 Nf6 3. f4 Nc6 4. d3 Bb4 5. Bd2 d6 6. Nf3 O-O 7. a3 Bc5 8. Nd5 Nd4 9. Nxd4 Bxd4 10. fxe5 dxe5 11. Ba5 b6 12. Bb4 Nxd5 13. Bxf8 Kxf8 14. exd5 Qxd5 15. Qh5 h6 16. O-O-O Qa2 17. c3 Be3+ 18. Kc2 Be6 19. Qxe5 Qb3+ 20. Kb1 Qxd1# 0-1"
ROOT = Path(__file__).resolve().parents[1]
ENGINE = ROOT / "Assets" / "stockfish" / "stockfish-19-lite-single.js"

spec = importlib.util.spec_from_file_location("rook_review", ROOT / "python" / "review.py")
rook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rook)

game = chess.pgn.read_game(StringIO(PGN))
if game is None or game.errors:
    raise RuntimeError("PGN parsing failed: " + str(getattr(game, "errors", None)))
board = game.board()
moves = []
fens = [board.fen()]
for move in game.mainline_moves():
    piece = board.piece_at(move.from_square)
    captured = board.piece_at(move.to_square)
    if board.is_en_passant(move):
        captured = chess.Piece(chess.PAWN, not board.turn)
    moves.append({
        "san": board.san(move), "uci": move.uci(),
        "from": chess.square_name(move.from_square),
        "to": chess.square_name(move.to_square),
        "piece": chess.piece_symbol(piece.piece_type),
        "color": "w" if piece.color == chess.WHITE else "b",
        "captured": chess.piece_symbol(captured.piece_type) if captured else None,
        "promotion": chess.piece_symbol(move.promotion) if move.promotion else None,
    })
    board.push(move)
    fens.append(board.fen())

proc = subprocess.Popen(
    ["node", str(ENGINE)], cwd=ROOT, stdin=subprocess.PIPE,
    stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1
)
def send(command):
    proc.stdin.write(command + "\n")
    proc.stdin.flush()

def until(marker):
    while True:
        line = proc.stdout.readline()
        if not line:
            raise RuntimeError("Stockfish exited before " + marker)
        line = line.strip()
        if line == marker:
            return

send("uci")
until("uciok")
send("setoption name Threads value 1")
send("setoption name Hash value 32")
send("setoption name MultiPV value 1")
send("setoption name UCI_AnalyseMode value true")
send("ucinewgame")
send("isready")
until("readyok")

evals = [None] * len(fens)
bestmoves = [None] * len(fens)
mates = [False] * len(fens)
position_depths = []
for idx, fen in enumerate(fens):
    send("setoption name Clear Hash")
    send("position fen " + fen)
    send("go depth 14")
    best_depth = -1
    chosen_score = None
    chosen_mate = False
    chosen_best = None
    while True:
        raw = proc.stdout.readline()
        if not raw:
            raise RuntimeError("Stockfish ended during position " + str(idx))
        line = raw.strip()
        if line.startswith("info ") and " score " in line and not re.search(r"\\b(lowerbound|upperbound)\\b", line):
            depth_match = re.search(r"\\bdepth (\\d+)", line)
            score_match = re.search(r"score (cp|mate) (-?\\d+)", line)
            depth = int(depth_match.group(1)) if depth_match else -1
            if score_match and depth >= best_depth:
                best_depth = depth
                is_mate = score_match.group(1) == "mate"
                value = int(score_match.group(2))
                side_score = (-30000 if value == 0 else (1 if value > 0 else -1) * (30000 - min(299, abs(value)) * 100)) if is_mate else value
                # Match analysis.js: UCI score is side-to-move perspective;
                # even-indexed FENs have White to move, odd-indexed FENs Black.
                chosen_score = side_score if idx % 2 == 0 else -side_score
                chosen_mate = is_mate
        if line.startswith("bestmove "):
            chosen_best = line.split()[1]
            break
    evals[idx] = chosen_score
    bestmoves[idx] = chosen_best
    mates[idx] = chosen_mate
    position_depths.append(best_depth)

proc.stdin.write("quit\n")
proc.stdin.flush()
proc.wait(timeout=15)

reviews = json.loads(rook.review_game(
    json.dumps(moves), json.dumps(evals), json.dumps(bestmoves),
    json.dumps(mates), json.dumps({"white": 812, "black": 842})
))
print("ENGINE=Stockfish 19 bundled TheRook build; depth=14; positions=" + str(len(fens)))
print("PGN moves=" + str(len(moves)) + "; result=" + str(game.headers.get("Result")))
print("ply | move | White eval before→after (cp) | mover EP loss | kind | best move")
for i, item in enumerate(reviews):
    before = evals[i]
    after = evals[i+1] if i+1 < len(evals) else None
    fmt = lambda x: "NA" if x is None else ("%+d" % x)
    print("%2d | %-7s | %s → %s | %6.2f%% | %-10s | %s" % (
        i+1, item["san"], fmt(before), fmt(after),
        item["ep_loss"]*100, item["kind"], item.get("bestmove") or "—"
    ))
for color, name in [("w", "WHITE"), ("b", "BLACK")]:
    own = [r for r in reviews if r["color"] == color]
    mean_loss = sum(float(r.get("ep_loss") or 0) for r in own) / len(own)
    accuracy = max(0.0, min(100.0, 100.0 * math.exp(-2.4 * mean_loss)))
    base = 812 if color == "w" else 842
    perf = max(400, min(3000, round(base + (accuracy - 75) * 5)))
    counts = {}
    for r in own:
        counts[r["kind"]] = counts.get(r["kind"], 0) + 1
    print("%s ACCURACY=%.1f%% PERFORMANCE_EST=%d COUNTS=%s" % (name, accuracy, perf, json.dumps(counts, sort_keys=True)))
print("TERMINAL_FEN=" + fens[-1])
