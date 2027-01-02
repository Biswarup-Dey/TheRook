"""Regression tests for TheRook's move-review sacrifice detection."""

import sys
import unittest
from pathlib import Path

import chess

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "python"))

from review import (  # noqa: E402
    _has_equal_or_better_recapture,
    _is_genuine_sacrifice_offer,
)


class BrilliantSacrificeTests(unittest.TestCase):
    def test_defended_bishop_equal_trade_is_not_a_sacrifice(self):
        # White's bishop on c4 can take Black's bishop on e6, but the f7 pawn
        # can legally recapture. This is an equal bishop exchange, not a sac.
        board = chess.Board("rn1q1rk1/ppp1bppp/3pbn2/4p3/2B1P3/2PN1PNP/PPP2PP1/R1BQ1RK1 w - - 1 8")
        offer_square = chess.E6
        self.assertIn(board.parse_san("Bxe6"), list(board.legal_moves))

        self.assertTrue(
            _has_equal_or_better_recapture(
                board, offer_square, chess.BLACK, offered_piece_value=3
            )
        )
        self.assertFalse(
            _is_genuine_sacrifice_offer(
                board, offer_square, chess.BLACK,
                moving_piece_value=3, captured_value=0
            )
        )

    def test_undefended_bishop_offer_remains_a_genuine_sacrifice(self):
        # The same bishop is now genuinely hanging: after Bxe6, Black has no
        # legal recapture on e6.
        board = chess.Board("7k/8/4b3/8/2B5/8/8/7K w - - 0 1")
        offer_square = chess.E6

        self.assertFalse(
            _has_equal_or_better_recapture(
                board, offer_square, chess.BLACK, offered_piece_value=3
            )
        )
        self.assertTrue(
            _is_genuine_sacrifice_offer(
                board, offer_square, chess.BLACK,
                moving_piece_value=3, captured_value=0
            )
        )

    def test_offer_is_not_a_sacrifice_when_no_legal_capture_exists(self):
        # There is no legal opponent capture of the offered bishop in this
        # position, so it is not an offer/sacrifice under this detector.
        board = chess.Board("7k/8/4b3/8/8/8/8/7K w - - 0 1")
        self.assertFalse(
            _is_genuine_sacrifice_offer(
                board, chess.E6, chess.BLACK,
                moving_piece_value=3, captured_value=0
            )
        )


if __name__ == "__main__":
    unittest.main()
