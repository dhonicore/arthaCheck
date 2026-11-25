"""Consistent units and rounding for every ArthaCheck financial figure.

Units
-----
* Money: whole Indian rupees (integers). No paise are modelled or displayed.
* Rates: percent per annum as a float (23.7 means 23.7% p.a.).
* Tenure: whole months. FOIR and slider changes: percent as a float.

Rounding
--------
* Rupees: half-up to the nearest integer, matching JavaScript Math.round for
  non-negative values used by the existing UI engines.
* Displayed percentages: half-up to one decimal; a trailing `.0` is dropped.
* APR comparisons use full internal precision; only display rounds to 1dp.
"""

from __future__ import annotations

import math
from decimal import Decimal, ROUND_HALF_UP

GST_RATE = 0.18
UPI_LEAKAGE_RATE = 0.15
PAY_DROP_SHOCK_RATE = 0.10


def round_half_up(value: float) -> int:
    """Round a non-negative money-like float half-up to whole rupees."""
    if not math.isfinite(value):
        raise ValueError("Cannot round a non-finite value")
    return math.floor(value + 0.5)


def round_signed_half_up(value: float) -> int:
    """Mirror JavaScript Math.round for signed values (half rounds toward +∞)."""
    if not math.isfinite(value):
        raise ValueError("Cannot round a non-finite value")
    return math.floor(value + 0.5)


def format_percent_1(value: float) -> str:
    """One-decimal, half-up percent string with no trailing .0."""
    if not math.isfinite(value):
        return "—"
    rounded = Decimal(str(value)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP)
    if rounded == rounded.to_integral_value():
        return str(int(rounded))
    return f"{rounded:f}"


def clamp_non_negative(value: float | int | None) -> int:
    if value is None or not math.isfinite(float(value)):
        return 0
    return max(0, round_half_up(float(value)))


def clamp_range(value: float | int | None, minimum: int, maximum: int) -> int:
    if value is None or not math.isfinite(float(value)):
        return minimum if minimum > 0 else 0
    return min(maximum, max(minimum, round_half_up(float(value))))
