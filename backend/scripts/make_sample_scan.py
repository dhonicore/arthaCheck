"""Create a fictional scanned-KFS PNG fixture with PII-like patterns for M8 QA."""

from __future__ import annotations

from pathlib import Path

import pymupdf

OUT = Path(__file__).resolve().parents[2] / "web" / "artifacts" / "m8" / "fixture-scan.png"
TEXT = """SAMPLE KFS - FICTIONAL
Validity: This offer is valid for 2 working days from the date of issue.
Rate type: Floating. Rate of interest: 14% p.a.
Sanctioned amount: Rs.1,00,000. Monthly EMI: Rs.5,000. Tenor: 24 months.
Insurance: Optional credit-life insurance of Rs.4,800 is added to the loan amount.
PAN: ABCDE1234F Aadhaar: 1234 5678 9012 Phone: 98765 43210"""


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    document = pymupdf.open()
    page = document.new_page()
    page.insert_textbox(pymupdf.Rect(40, 40, 560, 400), TEXT, fontsize=12)
    page.get_pixmap(matrix=pymupdf.Matrix(2, 2)).save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
