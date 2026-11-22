# Official source verification log

Verification date: **2026-11-22**. Only the five schemes in scope were checked against current
official government pages. Rules are simplified screening prompts; they are pointers, never
eligibility decisions. A scheme is marked `verified` in `schemes.v1.json` only when **every** rule is
directly supported by the cited official text.

## Verified schemes (5)

| ID | Authoritative URL | Exact supporting condition | Access date |
|---|---|---|---|
| `pmjdy` | https://financialservices.gov.in/pradhan-mantri-jan-dhan-yojana-pmjdy | Department of Financial Services: focus shifted from “every household” to “every unbanked adult”; offers “To unbanked persons a basic bank account without any minimum balance requirement, called a Basic Savings Bank Deposit (BSBD) account”. | 2026-11-22 |
| `pmsby` | https://financialservices.gov.in/pmsby | DFS FAQ: “All individual (single or joint) account holders of participating banks / Post office, in the age group of 18 to 70 years are entitled to join.” | 2026-11-22 |
| `pmjjby` | https://financialservices.gov.in/pmjjby | DFS FAQ: “All individual (single or joint) account holders of participating banks / Post office, in the age group of 18 to 50 years are entitled to join.” | 2026-11-22 |
| `eshram` | https://eshram.gov.in/faqs | e-Shram FAQ Q3: “Any worker who is a home-based worker, self-employed worker or a wage worker working in the unorganised sector and not a member of ESIC or EPFO, is called an unorganised worker.” Q30: age 16+ for registration. | 2026-11-22 |
| `pmsvanidhi` | https://pmsvanidhi.mohua.gov.in/Home/PreApplication | MoHUA pre-application: “You will fall in one of the following 4 categories of Street vendors…”; portal describes a special micro-credit facility for street vendors. | 2026-11-22 |

Notes: the `bankAccount` answer is a coarse yes/no prompt; official-only checks still require an
account with a **participating** bank/Post office. Age bands map to the inclusive official ranges.
For PM SVANidhi, ULB survey/CoV/LoR and notified-State conditions remain official-only checks.
The original broken links for PMJDY, PMSBY and PMJJBY were replaced with working DFS pages.

## Still unverified (10)

| ID | Link status on 2026-11-22 |
|---|---|
| `apy` | Homepage opened; rule text not verified |
| `ssy` | HTTP 404 |
| `pmkisan` | TLS certificate error |
| `pmfby` | Homepage opened; rule text not verified |
| `pmvishwakarma` | Homepage opened; rule text not verified |
| `mudra` | TLS certificate error |
| `standupindia` | Homepage opened; rule text not verified |
| `pmegp` | DNS lookup failed |
| `pmay_u` | Homepage opened; rule text not verified |
| `nsap` | DNS lookup failed |

These 10 records keep `verification.status: "unverified"` and `verified: false` rules, and the
matcher always returns `information_only` for them. Five official links remain broken (404, TLS,
DNS). No rule was inferred from incomplete information, and no scheme screening is presented as
validated. No personal data was used.
