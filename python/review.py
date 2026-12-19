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
    "best": [
        "Engine's top move. Don't get used to this.",
        "Best. The calculator has temporarily stopped judging you.",
    ],
    "excellent": [
        "Excellent. You were almost annoyingly accurate there.",
        "Nearly perfect. Suspicious behaviour.",
    ],
    "good": [
        "Good move. You may keep your chess privileges.",
        "Solid. The engine has no immediate complaints.",
        "Good stuff. Please don't let this confidence go to your head.",
    ],
    "inaccuracy": [
        "A small wobble. The position noticed.",
        "Not a disaster, but there was a cleaner move.",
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

def _expected_points(cp, rating):
    """Transparent local approximation; Chess.com's fitted EPM curve is private."""
    rating = max(400, min(3000, int(rating or 1200)))
    scale = max(150.0, min(310.0, 220.0 + (rating - 1200) * 0.035))
    x = max(-12.0, min(12.0, float(cp) / scale))
    win = 1.0 / (1.0 + (2.718281828 ** (-x)))
    draw = 0.5 * (2.718281828 ** (-abs(float(cp)) / 250.0))
    return max(0.0, min(1.0, win * (1.0 - draw) + draw * 0.5))

def _base_classification(ep_loss):
    if ep_loss <= 0.005:
        return "best"
    if ep_loss <= 0.02:
        return "excellent"
    if ep_loss <= 0.05:
        return "good"
    if ep_loss <= 0.10:
        return "inaccuracy"
    if ep_loss <= 0.20:
        return "mistake"
    return "blunder"

def review_game(moves_json, evals_json, bestmoves_json="[]", mates_json="[]", ratings_json="{}"):
    moves = json.loads(moves_json)
    evals = json.loads(evals_json)
    bestmoves = json.loads(bestmoves_json)
    mates = json.loads(mates_json)
    ratings = json.loads(ratings_json or "{}")
    white_rating = int(ratings.get("white", 1200) or 1200)
    black_rating = int(ratings.get("black", 1200) or 1200)
    reviews = []
    board = chess.Board()
    played_prefix = []
    previous_ep_loss = 0.0

    for i, move in enumerate(moves):
        color = move.get("color", "w")
        rating = white_rating if color == "w" else black_rating
        played_prefix.append(move.get("uci", ""))
        best = bestmoves[i] if i < len(bestmoves) else None
        before = evals[i] if i < len(evals) else None
        after = evals[i + 1] if i + 1 < len(evals) else None

        sign = 1 if color == "w" else -1
        before_cp = (before or 0) * sign
        after_cp = (after or 0) * sign
        before_ep = _expected_points(before_cp, rating) if before is not None else 0.5
        after_ep = _expected_points(after_cp, rating) if after is not None else before_ep
        ep_loss = max(0.0, before_ep - after_ep)
        loss = int(round(before_cp - after_cp)) if before is not None and after is not None else 0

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

        legal_count_before = board.legal_moves.count()
        board.push_uci(move["uci"])
        enemy = board.turn
        own = not enemy
        is_book = i < 12 and _is_book(played_prefix)

        # Brilliant is reserved for a genuine non-capturing piece sacrifice.
        # Equal exchanges, recaptures, and trades of equal material must never
        # qualify merely because the destination square is attacked.
        sacrifice_square = chess.parse_square(move["to"])
        is_non_capture_sacrifice = (
            moving_piece_value >= 3
            and captured_value == 0
            and captured_piece is None
        )
        # Only count a genuine, immediately capturable, undefended piece offer.
        # Merely moving a piece onto an attacked square is not a sacrifice.
        enemy_can_take = any(candidate.to_square == sacrifice_square for candidate in board.legal_moves)
        own_defends_offer = board.is_attacked_by(own, sacrifice_square)
        sacrifice_is_offered = board.is_attacked_by(enemy, sacrifice_square) and enemy_can_take and not own_defends_offer
        is_brilliant = (
            is_non_capture_sacrifice
            and sacrifice_is_offered
            and best == move.get("uci")
            and ep_loss <= 0.01
            and after_ep >= 0.45
            and before_ep < 0.90
        )

        kind = _base_classification(ep_loss)
        if previous_ep_loss >= 0.10 and before_ep >= 0.65 and after_ep < 0.58:
            kind = "miss"

        only_move = legal_count_before == 1
        if kind not in ("miss", "blunder", "mistake") and best == move.get("uci") and ep_loss <= 0.02 and (
            (after_ep - before_ep) >= 0.12 or only_move
        ):
            kind = "great"

        gives_check = board.is_check()
        attacks_valuable = any(
            board.piece_at(square) and board.piece_at(square).color == enemy
            and board.piece_at(square).piece_type in (chess.QUEEN, chess.ROOK)
            and board.is_attacked_by(own, square)
            for square in chess.SQUARES
        )
        if is_book:
            kind = "book"
        elif is_brilliant:
            kind = "brilliant"

        next_move = moves[i + 1] if i + 1 < len(moves) else {}
        if kind == "brilliant" and piece_type == chess.ROOK:
            comment = "AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!"
        elif kind == "blunder" and piece_type == chess.QUEEN:
            comment = "You dumb piece of pawn. Even if you ever reach the back rank, I will keep you as a pawn."
        elif kind == "blunder" and piece_type == chess.ROOK and next_move.get("captured") == "r" and next_move.get("to") == move.get("to"):
            comment = "And he sacrifices the rook for a jar of dirt. Great deal."
        else:
            comment = random.choice(COMMENTS.get(kind, COMMENTS["good"]))

        labels = {
            "book": "BOOK", "brilliant": "BRILLIANT", "great": "GREAT",
            "best": "BEST", "excellent": "EXCELLENT", "good": "GOOD",
            "inaccuracy": "INACCURACY",
            "mistake": "MISTAKE", "miss": "MISS", "blunder": "BLUNDER",
        }
        reviews.append({
            "ply": i + 1, "san": move.get("san", "?"), "color": color,
            "kind": kind, "label": labels.get(kind, kind.upper()),
            "loss_cp": loss, "ep_loss": round(ep_loss, 4),
            "expected_points_before": round(before_ep, 4),
            "expected_points_after": round(after_ep, 4),
            "rating_used": rating, "bestmove": best, "comment": comment,
        })
        previous_ep_loss = ep_loss

    return json.dumps(reviews)
