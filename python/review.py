"""Move-by-move commentary for TheRook, executed in-browser by Pyodide."""
import json
import random
import io
import chess
import chess.pgn


def parse_game(pgn_text):
    """Parse PGN and return a JSON-safe move list plus every position FEN."""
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
    moves = []
    positions = [board.fen()]
    for move in game.mainline_moves():
        if len(moves) >= 500:
            raise ValueError("Games are limited to 500 half-moves.")
        piece = board.piece_at(move.from_square)
        captured = board.piece_at(move.to_square)
        if board.is_en_passant(move):
            captured = chess.Piece(chess.PAWN, not board.turn)
        moves.append({
            "san": board.san(move),
            "uci": move.uci(),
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

GENERAL_BLUNDERS = [
    "No shit, Sherlock. You suck.",
    "Move so brilliant our engine thinks it is a blunder.",
    "Wow, what an idiot.",
    "That move was so brilliant Stockfish checked whether you were trolling.",
    "Wow. That move needs adult supervision.",
    "The evaluation bar just filed a complaint.",
    "A bold move. Unfortunately, bold is not the same as good.",
]

def review_game(moves_json, evals_json):
    moves = json.loads(moves_json)
    evals = json.loads(evals_json)
    reviews = []
    for i, move in enumerate(moves):
        if i + 1 >= len(evals) or evals[i] is None or evals[i + 1] is None:
            continue
        color = move.get("color", "w")
        before = evals[i] if color == "w" else -evals[i]
        after = evals[i + 1] if color == "w" else -evals[i + 1]
        loss = before - after
        piece = move.get("piece", "")
        next_move = moves[i + 1] if i + 1 < len(moves) else {}
        piece_was_taken = (
            next_move.get("captured") == piece
            and next_move.get("to") == move.get("to")
        )
        if piece == "r" and piece_was_taken:
            if loss < 180:
                kind = "rook-sacrifice"
                line = "AND... AND HE SACRIFICED... THE ROOOOOOOOOOKKKKK!!!!!!!!!!!!"
            else:
                kind = "rook-blunder"
                line = "And he sacrifices the rook for a jar of dirt. Great deal."
        elif piece == "q" and loss >= 250:
            kind = "queen-blunder"
            line = "You dumb piece of pawn. Even if you ever reach the back rank, I will keep you as a pawn."
        elif loss >= 250:
            kind = "blunder"
            line = random.choice(GENERAL_BLUNDERS)
        elif loss >= 120:
            kind = "mistake"
            line = random.choice([
                "The engine would like to speak to you in private.",
                "That move was... a choice.",
                "Somewhere, a chess coach just sighed.",
            ])
        else:
            continue
        reviews.append({
            "ply": i + 1,
            "san": move.get("san", "?"),
            "kind": kind,
            "loss_cp": int(loss),
            "comment": line,
        })
    return json.dumps(reviews)
