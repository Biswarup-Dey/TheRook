"""Move-by-move commentary for TheRook, executed in-browser by Pyodide."""
import json
import random

GENERAL_BLUNDERS = [
    "No shit, Sherlock. Even the engine saw that coming.",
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
            line = "You absolute pawn. Even if you reach the back rank, I'm keeping you as a pawn."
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
