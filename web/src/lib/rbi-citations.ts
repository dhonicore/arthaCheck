export interface RbiCitation {
  id: string;
  authority: string;
  documentTitle: string;
  referenceNumber: string;
  date: string;
  paragraph: string;
  quote: string;
  url: string;
}

export const RBI_CITATIONS = {
  kfsValidity: {
    id: "kfs-validity",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 5",
    quote:
      "the KFS shall be provided with a unique proposal number and shall have a validity period of at least three working days for loans having tenor of seven days or more, and a validity period of one working day for loans having tenor of less than seven days.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
  },
  kfsUnstatedCharges: {
    id: "kfs-unstated-charges",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 8",
    quote:
      "Any fees, charges, etc. which are not mentioned in the KFS, cannot be charged by the REs to the borrower at any stage during the term of the loan, without explicit consent of the borrower.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
  },
  kfsInsurance: {
    id: "kfs-insurance",
    authority: "Reserve Bank of India",
    documentTitle: "Key Facts Statement (KFS) for Loans & Advances",
    referenceNumber: "RBI/2024-25/18 DOR.STR.REC.13/13.03.00/2024-25",
    date: "April 15, 2024",
    paragraph: "Paragraph 7",
    quote:
      "Charges recovered from the borrowers by the REs on behalf of third-party service providers on actual basis, such as insurance charges, legal charges etc., shall also form part of the APR and shall be disclosed separately.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12663",
  },
  digitalLendingCoolingOff: {
    id: "digital-lending-cooling-off",
    authority: "Reserve Bank of India",
    documentTitle: "Reserve Bank of India (Digital Lending) Directions, 2025",
    referenceNumber: "RBI/2025-26/36 DOR.STR.REC.19/21.07.001/2025-26",
    date: "May 8, 2025",
    paragraph: "Paragraph 10(i)",
    quote:
      "The borrower shall be given an explicit option to exit a digital loan by paying the principal and the proportionate APR without any penalty during an initial cooling-off period. The cooling off period shall be determined by the Board of the RE as laid down in their loan policy, subject to the period so determined not being less than one day.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12848",
  },
  penalCharges: {
    id: "penal-charges",
    authority: "Reserve Bank of India",
    documentTitle: "Fair Lending Practice - Penal Charges in Loan Accounts",
    referenceNumber: "RBI/2023-24/53 DoR.MCS.REC.28/01.01.001/2023-24",
    date: "August 18, 2023",
    paragraph: "Paragraph 3(i)",
    quote:
      "Penalty, if charged, for non-compliance of material terms and conditions of loan contract by the borrower shall be treated as penal charges and shall not be levied in the form of penal interest that is added to the rate of interest charged on the advances. There shall be no capitalisation of penal charges i.e., no further interest computed on such charges.",
    url: "https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12527",
  },
  prePaymentCharges: {
    id: "pre-payment-charges",
    authority: "Reserve Bank of India",
    documentTitle: "Reserve Bank of India (Pre-payment Charges on Loans) Directions, 2025",
    referenceNumber: "RBI/2025-26/64 DoR.MCS.REC.38/01.01.001/2025-26",
    date: "July 2, 2025",
    paragraph: "Paragraph 5(i) and 5(iii)",
    quote:
      "For all loans granted for purposes other than business to individuals, with or without co-obligant(s), an RE shall not levy pre-payment charges. The Directions at paragraphs 5(i) and 5(ii) above shall be applicable irrespective of the source of funds used for pre-payment of loans, either in part or in full, and without any minimum lock-in period.",
    url: "https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12878",
  },
} satisfies Record<string, RbiCitation>;

export type RbiCitationId = keyof typeof RBI_CITATIONS;
