"""Move-by-move classifications for TheRook, executed in-browser by Pyodide."""
import json
import random
import io
import chess
import chess.pgn

def parse_game(pgn_text):
    if not isinstance(pgn_text, str) or not pgn_text.strip():
        raise ValueError("Paste or upload a PGN first.")
    if len(pgn_text) > 100_000:
        raise ValueError("PGN is too large (100 KB maximum).")
    game = chess.pgn.read_game(io.StringIO(pgn_text))
    if game is None:
        raise ValueError("No chess game was found in that PGN.")
    if game.errors:
        raise ValueError("PGN could not be parsed: " + str(game.errors[0]))
    board = game.board()
    moves, positions = [], [board.fen()]
    for move in game.mainline_moves():
        if len(moves) >= 500:
            raise ValueError("Games are limited to 500 half-moves.")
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
        positions.append(board.fen())
    if not moves:
        raise ValueError("The PGN has no moves to analyse.")
    return json.dumps({"headers": dict(game.headers), "moves": moves, "positions": positions})

# Common opening lines in UCI. A move is BOOK only while the played game
# continues to match one of these known starter lines.
BOOK_LINES = [
    "e2e4 e7e5 g1f3 b8c6 f1b5",
    "e2e4 e7e5 g1f3 b8c6 f1c4",
    "e2e4 e7e5 f2f4",
    "e2e4 c7c5 g1f3 d7d6",
    "e2e4 c7c5 g1f3 b8c6",
    "e2e4 e7e6 d2d4 d7d5",
    "e2e4 c7c6 d2d4 d7d5",
    "d2d4 d7d5 c2c4",
    "d2d4 g8f6 c2c4 e7e6",
    "d2d4 g8f6 c1f4",
    "g1f3 d7d5 d2d4",
    "c2c4 e7e5",
    "e2e4 e7e5 d2d4",
    "e2e4 e7e5 g1f3 g8f6",
]
BOOK_LINES = [line.split() for line in BOOK_LINES]

COMMENTS = {
    "book": [
        "Book move. You have successfully followed instructions written by people smarter than us.",
        "Opening theory! Look at you, pretending you studied.",
        "Still in the book. The chess gods haven't started testing you yet.",
    ],
    "blunder": [
        "No shit, Sherlock. That move donated the position.",
        "Move so brilliant our engine thinks it is a blunder.",
        "Wow, what an idiot. The evaluation bar needs a minute.",
        "That move has been reported missing to the chess authorities.",
    ],
    "miss": [
        "There was a much better opportunity. You walked straight past it.",
        "The winning idea was right there. You chose sightseeing instead.",
        "A chance missed. Stockfish is pointing at the obvious move.",
    ],
    "mistake": [
        "Not catastrophic, just deeply inconvenient.",
        "That move was... a choice.",
        "Somewhere, a chess coach just sighed.",
    ],
    "good": [
        "Good move. You may keep your chess privileges.",
        "Solid. The engine has no immediate complaints.",
        "Good stuff. Please don't let this confidence go to your head.",
    ],
    "great": [
        "Great move. You found Stockfish's top choice. Suspiciously competent.",
        "Best move according to the engine. Who taught you that?",
        "Excellent. The calculator approves.",
    ],
    "brilliant": [
        "AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!",
        "A brilliant sacrifice. The engine sees the point. The opponent may need a minute.",
        "You gave material away and somehow got more back. That's actually brilliant.",
    ],
}

def _is_book(prefix):
    return any(len(prefix) <= len(line) and line[:len(prefix)] == prefix for line in BOOK_LINES)

def review_game(moves_json, evals_json, bestmoves_json="[]", mates_json="[]"):
    moves = json.loads(moves_json)
    evals = json.loads(evals_json)
    bestmoves = json.loads(bestmoves_json)
    mates = json.loads(mates_json)
    reviews = []
    board = chess.Board()
    played_prefix = []
    for i, move in enumerate(moves):
        color = move.get("color", "w")
        played_prefix.append(move.get("uci", ""))
        best = bestmoves[i] if i < len(bestmoves) else None

        before = evals[i] if i < len(evals) else None
        after = evals[i + 1] if i + 1 < len(evals) else None
        if before is None or after is None:
            loss = 0
        else:
            sign = 1 if color == "w" else -1
            mover_before = before * sign
            mover_after = after * sign
            loss = int(round(mover_before - mover_after))

        piece_type = board.piece_type_at(chess.parse_square(move["from"]))
        piece_values = {
            chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3,
            chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 100,
        }
        moving_piece_value = piece_values.get(piece_type, 0)
        target = chess.parse_square(move["to"])
        captured_piece = board.piece_at(target)
        if board.is_en_passant(chess.Move.from_uci(move["uci"])):
            captured_value = piece_values[chess.PAWN]
        else:
            captured_value = piece_values.get(captured_piece.piece_type, 0) if captured_piece else 0

        board.push_uci(move["uci"])
        enemy = board.turn
        own = not enemy

        # A Brilliant must be a real investment of material, not an equal
        # exchange. Require a valuable piece to be genuinely offered,
        # Stockfish's top move, and a sound resulting evaluation.
        material_sacrifice = moving_piece_value >= 3 and moving_piece_value > captured_value
        is_brilliant_sacrifice = (
            material_sacrifice
            and board.is_attacked_by(enemy, target)
            and not board.is_attacked_by(own, target)
            and best == move.get("uci")
            and loss <= 25
        )
        is_book = i < 12 and _is_book(played_prefix)

        # Only call a move a BLUNDER when the engine's best reply
        # demonstrates a concrete material loss, or the resulting position
        # contains a forced mate against the player who just moved.
        next_best = bestmoves[i + 1] if i + 1 < len(bestmoves) else None
        forced_material_loss = False
        if next_best:
            try:
                reply = chess.Move.from_uci(next_best)
                if reply in board.legal_moves:
                    captured = board.piece_at(reply.to_square)
                    if board.is_en_passant(reply):
                        captured = chess.Piece(chess.PAWN, board.turn)
                    captured_value = piece_values.get(captured.piece_type, 0) if captured else 0
                    forced_material_loss = bool(
                        captured
                        and captured.color == (not board.turn)
                        and captured_value >= 3
                    )
            except (ValueError, TypeError):
                forced_material_loss = False

        after_mate = mates[i + 1] if i + 1 < len(mates) else None
        mover_after_eval = (after if after is not None else 0) * (1 if color == "w" else -1)
        forced_mate_against_mover = bool(
            after_mate
            and mover_after_eval <= 0
        )

        is_blunder = loss >= 300 and (forced_material_loss or forced_mate_against_mover)

        if is_book:
            kind = "book"
        elif is_blunder:
            kind = "blunder"
        elif loss >= 140:
            kind = "mistake"
        elif loss >= 65:
            kind = "miss"
        elif is_brilliant_sacrifice:
            kind = "brilliant"
        elif best and best == move.get("uci"):
            kind = "great"
        elif loss <= 35:
            kind = "good"
        else:
            kind = "good"

        next_move = moves[i + 1] if i + 1 < len(moves) else {}
        if kind == "brilliant" and piece_type == chess.ROOK:
            comment = "AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!"
        elif kind == "blunder" and piece_type == chess.QUEEN:
            comment = "You dumb piece of pawn. Even if you ever reach the back rank, I will keep you as a pawn."
        elif kind == "blunder" and piece_type == chess.ROOK and next_move.get("captured") == "r" and next_move.get("to") == move.get("to"):
            comment = "And he sacrifices the rook for a jar of dirt. Great deal."
        else:
            comment = random.choice(COMMENTS[kind])

        reviews.append({
            "ply": i + 1,
            "san": move.get("san", "?"),
            "color": color,
            "kind": kind,
            "label": kind.upper(),
            "loss_cp": loss,
            "bestmove": best,
            "comment": comment,
        })
    return json.dumps(reviews)
