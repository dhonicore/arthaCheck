"""Versioned registry of verified RBI citations.

Each record carries the rule identity, primary source, effective date, the
date it was last checked, its applicability and conditions, and the severity
used by the deterministic checks. The registry is data, not a legal opinion:
a rule only applies when its stated conditions match the loan.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class RbiCitation:
    rule_id: str
    authority: str
    document_title: str
    reference_number: str
    date: str
    paragraph: str
    quote: str
    url: str
    source_url: str
    applicability: str
    conditions: str
    severity: str
    effective_date: str
    last_verified: str


RBI_CITATIONS: dict[str, RbiCitation] = {
    "kfsValidity": RbiCitation(
        "KFS-VALIDITY-2024",
        "Reserve Bank of India",
        "Key Facts Statement (KFS) for Loans & Advances",
        "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
        "April 15, 2024",
        "Paragraph 5",
        "the KFS shall be provided with a unique proposal number and shall have a validity period of at least three working days for loans having tenor of seven days or more, and a validity period of one working day for loans having tenor of less than seven days.",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "All retail and MSME loans where a KFS is issued.",
        "A KFS is required; validity is 3 working days for tenor >= 7 days and 1 working day for tenor < 7 days.",
        "high",
        effective_date="2024-04-15",
        last_verified="2026-12-11",
    ),
    "kfsUnstatedCharges": RbiCitation(
        "KFS-UNSTATED-CHARGES-2024",
        "Reserve Bank of India",
        "Key Facts Statement (KFS) for Loans & Advances",
        "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
        "April 15, 2024",
        "Paragraph 8",
        "Any fees, charges, etc. which are not mentioned in the KFS, cannot be charged by the REs to the borrower at any stage during the term of the loan, without explicit consent of the borrower.",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "All regulated-entity loans where a KFS is issued.",
        "A charge not in the KFS cannot be levied without the borrower's explicit consent.",
        "high",
        effective_date="2024-04-15",
        last_verified="2026-12-11",
    ),
    "kfsInsurance": RbiCitation(
        "KFS-INSURANCE-APR-2024",
        "Reserve Bank of India",
        "Key Facts Statement (KFS) for Loans & Advances",
        "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
        "April 15, 2024",
        "Paragraph 7",
        "Charges recovered from the borrowers by the REs on behalf of third-party service providers on actual basis, such as insurance charges, legal charges etc., shall also form part of the APR and shall be disclosed separately.",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
        "All regulated-entity loans where third-party charges are recovered.",
        "Third-party charges such as insurance must form part of APR and be disclosed separately.",
        "medium",
        effective_date="2024-04-15",
        last_verified="2026-12-11",
    ),
    "digitalLendingCoolingOff": RbiCitation(
        "DIGITAL-LENDING-COOLING-OFF-2025",
        "Reserve Bank of India",
        "Reserve Bank of India (Digital Lending) Directions, 2025",
        "RBI/2025-26/36 DOR.STR.REC.19/21.07.001/2025-26",
        "May 8, 2025",
        "Paragraph 10(i)",
        "The borrower shall be given an explicit option to exit a digital loan by paying the principal and the proportionate APR without any penalty during an initial cooling-off period. The cooling off period shall be determined by the Board of the RE as laid down in their loan policy, subject to the period so determined not being less than one day.",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848",
        "Digital loans disbursed through a digital lending app or website by a regulated entity.",
        "The borrower must get a penalty-free exit during a Board-determined cooling-off period of at least one day.",
        "high",
        effective_date="2025-05-08",
        last_verified="2026-12-11",
    ),
    "penalCharges": RbiCitation(
        "PENAL-CHARGES-2023",
        "Reserve Bank of India",
        "Fair Lending Practice - Penal Charges in Loan Accounts",
        "RBI/2023-24/53 DoR.MCS.REC.28/01.01.001/2023-24",
        "August 18, 2023",
        "Paragraph 3(i)",
        "Penalty, if charged, for non-compliance of material terms and conditions of loan contract by the borrower shall be treated as penal charges and shall not be levied in the form of penal interest that is added to the rate of interest charged on the advances. There shall be no capitalisation of penal charges i.e., no further interest computed on such charges.",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527",
        "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527",
        "All loans where a penalty is charged for breach of material terms.",
        "Penalty must be a penal charge, not penal interest, and must not be capitalised.",
        "high",
        effective_date="2024-01-01",
        last_verified="2026-12-11",
    ),
    "prePaymentCharges": RbiCitation(
        "PREPAYMENT-CHARGES-2025",
        "Reserve Bank of India",
        "Reserve Bank of India (Pre-payment Charges on Loans) Directions, 2025",
        "RBI/2025-26/64 DoR.MCS.REC.38/01.01.001/2025-26",
        "July 2, 2025",
        "Paragraphs 5(i) and 5(iii)",
        "For all loans granted for purposes other than business to individuals, with or without co-obligant(s), an RE shall not levy pre-payment charges. The Directions at paragraphs 5(i) and 5(ii) above shall be applicable irrespective of the source of funds used for pre-payment of loans, either in part or in full, and without any minimum lock-in period.",
        "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
        "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
        "Loans to individuals for purposes other than business, with or without co-obligants.",
        "No pre-payment charges and no minimum lock-in for the covered individual non-business loans.",
        "high",
        effective_date="2025-07-02",
        last_verified="2026-12-11",
    ),
    "kfsApr": RbiCitation(
        "KFS-APR-ANNEX-B-2024",
        "Reserve Bank of India",
        "Key Facts Statement (KFS) for Loans & Advances",
        "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
        "April 15, 2024",
        "Paragraph 6 and Annex B",
        "The APR is the effective annualised rate computed from the actual cash flows; Annex B illustrates monthly IRR x 12.",
        "https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf",
        "https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf",
        "All retail and MSME loans where a KFS discloses an APR.",
        "Compare the disclosed APR with the APR implied by the actual EMI, fee and disbursement cash flows; a difference is a prompt to verify, not a legal finding.",
        "medium",
        effective_date="2024-04-15",
        last_verified="2026-12-11",
    ),
}
