"""Deterministic move review for TheRook, executed in-browser by Pyodide.

Stockfish supplies white-perspective centipawn/mate scores and best moves.
This module converts those scores to an expected-points approximation and
classifies each played move. Chess.com's exact CAPS2/EPM fitting is private,
so the accuracy and performance figures are clearly TheRook estimates.
"""
import json
import math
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
    "book": ["Book move. You have successfully followed instructions written by people smarter than us.", "Opening theory! Look at you, pretending you studied."],
    "blunder": ["No shit, Sherlock. That move donated the position.", "Wow, what an idiot. The evaluation bar needs a minute."],
    "miss": ["There was a much better opportunity. You walked straight past it.", "The winning idea was right there. You chose sightseeing instead."],
    "mistake": ["Not catastrophic, just deeply inconvenient.", "That move was... a choice."],
    "best": ["Engine's top move. Don't get used to this.", "Best. The calculator has temporarily stopped judging you."],
    "excellent": ["Excellent. You were almost annoyingly accurate there.", "Nearly perfect. Suspicious behaviour."],
    "good": ["Good move. You may keep your chess privileges.", "Solid. The engine has no immediate complaints."],
    "inaccuracy": ["A small wobble. The position noticed.", "Not a disaster, but there was a cleaner move."],
    "great": ["Great move. You found a difficult defensive resource.", "A genuinely important find. The calculator approves."],
    "brilliant": ["AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!", "A sound sacrifice. The opponent may need a minute."],
}


def _is_book(prefix):
    return any(len(prefix) <= len(line) and line[:len(prefix)] == prefix for line in BOOK_LINES)


def _expected_points(cp, rating):
    """Approximate expected score (win + half draw); Chess.com's fitted curve is private."""
    cp = float(cp or 0)
    if cp >= 29000:
        return 1.0
    if cp <= -29000:
        return 0.0
    rating = max(400, min(3000, int(rating or 1200)))
    scale = max(165.0, min(330.0, 215.0 + (rating - 1200) * 0.035))
    x = max(-12.0, min(12.0, cp / scale))
    win_chance = 1.0 / (1.0 + math.exp(-x))
    draw_chance = 0.50 * math.exp(-abs(cp) / 250.0)
    return max(0.0, min(1.0, win_chance * (1.0 - draw_chance) + draw_chance * 0.5))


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


def _comment(kind, ply):
    options = COMMENTS.get(kind, COMMENTS["good"])
    return options[(ply - 1) % len(options)]


PIECE_VALUES = {
    chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3,
    chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 100,
}


def _has_equal_or_better_recapture(board, offer_square, own_color, offered_piece_value):
    """Return True if an equal-or-higher-value attacker can take and be recaptured.

    The board is the position immediately after the alleged sacrifice, with the
    opponent to move. If the opponent can capture the offered piece and the
    original mover can legally recapture that attacker, the line is an exchange
    rather than a genuine piece sacrifice. Legal-move simulation respects pins
    and king-safety restrictions.
    """
    for capture in list(board.legal_moves):
        if capture.to_square != offer_square:
            continue
        attacker = board.piece_at(capture.from_square)
        offered = board.piece_at(offer_square)
        if attacker is None or offered is None or offered.color != own_color:
            continue
        attacker_value = PIECE_VALUES.get(attacker.piece_type, 0)
        if attacker_value < offered_piece_value:
            continue

        branch = board.copy()
        branch.push(capture)
        if branch.turn != own_color:
            continue
        if any(reply.to_square == offer_square for reply in branch.legal_moves):
            return True
    return False


def _is_genuine_sacrifice_offer(board, offer_square, own_color, moving_piece_value, captured_value):
    """Identify a real piece offer, excluding defended equal-value exchanges."""
    if moving_piece_value < 3 or captured_value >= moving_piece_value:
        return False
    if not any(move.to_square == offer_square for move in board.legal_moves):
        return False
    if _has_equal_or_better_recapture(board, offer_square, own_color, moving_piece_value):
        return False
    return True


def _has_tactical_material_compensation(board, offer_square, own_color):
    """Check whether accepting a genuine hanging sacrifice allows an immediate rook/queen win."""
    enemy_color = not own_color
    for capture in list(board.legal_moves):
        if capture.to_square != offer_square:
            continue
        captured_offer = board.piece_at(capture.to_square)
        if captured_offer is None or captured_offer.color != own_color:
            continue
        branch = board.copy()
        branch.push(capture)
        if branch.is_checkmate():
            return True
        # The sacrificer now moves. Look for a legal immediate capture of a rook
        # or queen; this catches simple poisoned-piece tactics without guessing
        # at deeper variations that this review data cannot verify.
        for reply in list(branch.legal_moves):
            victim = branch.piece_at(reply.to_square)
            if victim and victim.color == enemy_color and victim.piece_type in (chess.ROOK, chess.QUEEN):
                return True
    return False


def review_game(moves_json, evals_json, bestmoves_json="[]", mates_json="[]", ratings_json="{}"):
    moves = json.loads(moves_json)
    evals = json.loads(evals_json)
    bestmoves = json.loads(bestmoves_json)
    mates = json.loads(mates_json or "[]")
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
        played_uci = move.get("uci", "")
        played_prefix.append(played_uci)
        best = bestmoves[i] if i < len(bestmoves) else None
        before = evals[i] if i < len(evals) else None
        after = evals[i + 1] if i + 1 < len(evals) else None

        # JS normalizes every engine score to White's point of view.
        # Convert both endpoints to the player-who-moved perspective.
        sign = 1 if color == "w" else -1
        before_cp = float(before) * sign if before is not None else None
        after_cp = float(after) * sign if after is not None else None
        before_ep = _expected_points(before_cp, rating) if before_cp is not None else 0.5
        after_ep = _expected_points(after_cp, rating) if after_cp is not None else before_ep
        is_checkmate = False
        ep_loss = max(0.0, before_ep - after_ep)
        loss_cp = int(round(before_cp - after_cp)) if before_cp is not None and after_cp is not None else 0

        piece_type = board.piece_type_at(chess.parse_square(move["from"]))
        piece_values = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 100}
        moving_piece_value = piece_values.get(piece_type, 0)
        target = chess.parse_square(move["to"])
        captured_piece = board.piece_at(target)
        captured_value = piece_values.get(captured_piece.piece_type, 0) if captured_piece else 0
        if board.is_en_passant(chess.Move.from_uci(played_uci)):
            captured_value = piece_values[chess.PAWN]

        legal_count_before = board.legal_moves.count()
        board.push_uci(played_uci)
        is_checkmate = board.is_checkmate()
        # The game ends on this move: the mover has secured the point.
        if is_checkmate:
            after_ep = 1.0
            ep_loss = 0.0
            loss_cp = 0
        enemy = board.turn
        own = not enemy
        is_book = i < 12 and _is_book(played_prefix)

        # A defended equal-value exchange is not a piece sacrifice. Verify
        # the opponent's capture and the original mover's legal recapture.
        # This rejects moves such as ...Be6 when Bxe6 can be met by ...fxe6,
        # while retaining genuinely hanging or poisoned offers.
        sacrifice_offered = _is_genuine_sacrifice_offer(
            board, target, own, moving_piece_value, captured_value
        )
        poisoned_offer = (
            sacrifice_offered
            and _has_tactical_material_compensation(board, target, own)
        )
        opponent_best = bestmoves[i + 1] if i + 1 < len(bestmoves) else None
        opponent_takes_offer = False
        if opponent_best and opponent_best not in ("(none)", "0000"):
            try:
                opponent_takes_offer = chess.Move.from_uci(opponent_best).to_square == target
            except ValueError:
                pass
        is_brilliant = (
            sacrifice_offered and best == played_uci and ep_loss <= 0.01
            and after_ep >= 0.48
            and (not opponent_takes_offer or poisoned_offer)
        )

        kind = "checkmate" if is_checkmate else _base_classification(ep_loss)
        # "Miss" belongs to the player who had a winning chance after the
        # opponent's error but failed to retain that advantage.
        if not is_checkmate and previous_ep_loss >= 0.10 and before_ep >= 0.65 and after_ep < 0.58:
            kind = "miss"

        # Great is intentionally rare: a best move that demonstrably rescues
        # a clearly worse position, rather than simply any engine-best move.
        if (
            not is_checkmate and kind not in ("miss", "blunder", "mistake")
            and best == played_uci and ep_loss <= 0.02
            and before_ep <= 0.30 and after_ep >= 0.45
        ):
            kind = "great"

        if is_checkmate:
            kind = "checkmate"
        elif is_book:
            kind = "book"
        elif is_brilliant:
            kind = "brilliant"

        if kind == "checkmate":
            comment = "CHECKMATE. The game is over. No piece can be captured afterwards."
        elif kind == "brilliant" and piece_type == chess.ROOK:
            comment = "AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!"
        elif kind == "blunder" and piece_type == chess.QUEEN:
            comment = "You dumb piece of pawn. Even if you ever reach the back rank, I will keep you as a pawn."
        elif kind == "blunder" and piece_type == chess.ROOK:
            comment = "bro thinks he is levy"
        else:
            comment = _comment(kind, i + 1)

        labels = {
            "book": "BOOK", "brilliant": "BRILLIANT", "great": "GREAT",
            "best": "BEST", "excellent": "EXCELLENT", "good": "GOOD",
            "inaccuracy": "INACCURACY", "mistake": "MISTAKE",
            "miss": "MISS", "blunder": "BLUNDER", "checkmate": "CHECKMATE",
        }
        reviews.append({
            "ply": i + 1, "san": move.get("san", "?"), "color": color,
            "kind": kind, "label": labels.get(kind, kind.upper()),
            "loss_cp": loss_cp, "ep_loss": round(ep_loss, 5),
            "expected_points_before": round(before_ep, 5),
            "expected_points_after": round(after_ep, 5),
            "rating_used": rating, "bestmove": best,
            "is_mate_eval": bool(mates[i]) if i < len(mates) else False,
            "comment": comment,
        })
        previous_ep_loss = ep_loss

    return json.dumps(reviews)
