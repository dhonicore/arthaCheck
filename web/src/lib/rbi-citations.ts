export interface RbiCitation {
  id: string;
  ruleId: string;
  authority: string;
  documentTitle: string;
  referenceNumber: string;
  date: string;
  effectiveDate: string;
  lastVerified: string;
  paragraph: string;
  quote: string;
  url: string;
  sourceUrl: string;
  applicability: string;
  conditions: string;
  severity: "low" | "medium" | "high";
}

export const RBI_CITATIONS = {
  kfsValidity: {
    id: "kfs-validity",
    ruleId: "KFS-VALIDITY-2024",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 5",
    quote:
      "the KFS shall be provided with a unique proposal number and shall have a validity period of at least three working days for loans having tenor of seven days or more, and a validity period of one working day for loans having tenor of less than seven days.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    effectiveDate: "2024-04-15",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    applicability: "All retail and MSME loans where a KFS is issued.",
    conditions: "A KFS is required; validity is 3 working days for tenor >= 7 days and 1 working day for tenor < 7 days.",
    severity: "high",
  },
  kfsUnstatedCharges: {
    id: "kfs-unstated-charges",
    ruleId: "KFS-UNSTATED-CHARGES-2024",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 8",
    quote:
      "Any fees, charges, etc. which are not mentioned in the KFS, cannot be charged by the REs to the borrower at any stage during the term of the loan, without explicit consent of the borrower.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    effectiveDate: "2024-04-15",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    applicability: "All regulated-entity loans where a KFS is issued.",
    conditions: "A charge not in the KFS cannot be levied without the borrower's explicit consent.",
    severity: "high",
  },
  kfsInsurance: {
    id: "kfs-insurance",
    ruleId: "KFS-INSURANCE-APR-2024",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 7",
    quote:
      "Charges recovered from the borrowers by the REs on behalf of third-party service providers on actual basis, such as insurance charges, legal charges etc., shall also form part of the APR and shall be disclosed separately.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    effectiveDate: "2024-04-15",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
    applicability: "All regulated-entity loans where third-party charges are recovered.",
    conditions: "Third-party charges such as insurance must form part of APR and be disclosed separately.",
    severity: "medium",
  },
  digitalLendingCoolingOff: {
    id: "digital-lending-cooling-off",
    ruleId: "DIGITAL-LENDING-COOLING-OFF-2025",
    authority: "Reserve Bank of India",
    documentTitle: "Reserve Bank of India (Digital Lending) Directions, 2025",
    referenceNumber: "RBI/2025-26/36 DOR.STR.REC.19/21.07.001/2025-26",
    date: "May 8, 2025",
    paragraph: "Paragraph 10(i)",
    quote:
      "The borrower shall be given an explicit option to exit a digital loan by paying the principal and the proportionate APR without any penalty during an initial cooling-off period. The cooling off period shall be determined by the Board of the RE as laid down in their loan policy, subject to the period so determined not being less than one day.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848",
    effectiveDate: "2025-05-08",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848",
    applicability: "Digital loans disbursed through a digital lending app or website by a regulated entity.",
    conditions: "The borrower must get a penalty-free exit during a Board-determined cooling-off period of at least one day.",
    severity: "high",
  },
  penalCharges: {
    id: "penal-charges",
    ruleId: "PENAL-CHARGES-2023",
    authority: "Reserve Bank of India",
    documentTitle: "Fair Lending Practice - Penal Charges in Loan Accounts",
    referenceNumber: "RBI/2023-24/53 DoR.MCS.REC.28/01.01.001/2023-24",
    date: "August 18, 2023",
    paragraph: "Paragraph 3(i)",
    quote:
      "Penalty, if charged, for non-compliance of material terms and conditions of loan contract by the borrower shall be treated as penal charges and shall not be levied in the form of penal interest that is added to the rate of interest charged on the advances. There shall be no capitalisation of penal charges i.e., no further interest computed on such charges.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527",
    effectiveDate: "2024-01-01",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527",
    applicability: "All loans where a penalty is charged for breach of material terms.",
    conditions: "Penalty must be a penal charge, not penal interest, and must not be capitalised.",
    severity: "high",
  },
  prePaymentCharges: {
    id: "pre-payment-charges",
    ruleId: "PREPAYMENT-CHARGES-2025",
    authority: "Reserve Bank of India",
    documentTitle: "Reserve Bank of India (Pre-payment Charges on Loans) Directions, 2025",
    referenceNumber: "RBI/2025-26/64 DoR.MCS.REC.38/01.01.001/2025-26",
    date: "July 2, 2025",
    paragraph: "Paragraph 5(i) and 5(iii)",
    quote:
      "For all loans granted for purposes other than business to individuals, with or without co-obligant(s), an RE shall not levy pre-payment charges. The Directions at paragraphs 5(i) and 5(ii) above shall be applicable irrespective of the source of funds used for pre-payment of loans, either in part or in full, and without any minimum lock-in period.",
    url: "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
    effectiveDate: "2025-07-02",
    lastVerified: "2026-12-11",
    sourceUrl: "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
    applicability: "Loans to individuals for purposes other than business, with or without co-obligants.",
    conditions: "No pre-payment charges and no minimum lock-in for the covered individual non-business loans.",
    severity: "high",
  },
  kfsApr: {
    id: "kfs-apr-annex-b",
    ruleId: "KFS-APR-ANNEX-B-2024",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    effectiveDate: "2024-04-15",
    lastVerified: "2026-12-11",
    paragraph: "Paragraph 6 and Annex B",
    quote:
      "The APR is the effective annualised rate computed from the actual cash flows; Annex B illustrates monthly IRR x 12.",
    url: "https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf",
    sourceUrl: "https://rbidocs.rbi.org.in/rdocs/content/pdfs/CIRCULARKFS1504242_B.pdf",
    applicability: "All retail and MSME loans where a KFS discloses an APR.",
    conditions:
      "Compare the disclosed APR with the APR implied by the actual EMI, fee and disbursement cash flows; a difference is a prompt to verify, not a legal finding.",
    severity: "medium",
  },
} satisfies Record<string, RbiCitation>;

export type RbiCitationId = keyof typeof RBI_CITATIONS;
