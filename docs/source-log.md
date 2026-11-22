# Official source link check — scheme catalogue

Checked 2026-11-22 from this machine. Only link reachability was checked; **no scheme rule was
independently verified**. Every rule in `server/src/data/schemes.v1.json` is marked `verified: false`
and must be checked on the current official page before any demo. Links with a failing status need a
human replacement before the catalogue is shown as reviewed.

| ID | Official starting point | Result on 2026-11-22 |
|---|---|---|
| `pmjdy` | https://financialservices.gov.in/beta/en/pmjdy | HTTP 404 — “Page not found” |
| `pmsby` | https://jansuraksha.gov.in/Files/PMSBY/English/Rules.pdf | TLS certificate error — could not open |
| `pmjjby` | https://jansuraksha.gov.in/ | TLS certificate error — could not open |
| `apy` | https://www.pfrda.org.in/ | HTTP 200 — homepage opened; rule text not verified |
| `ssy` | https://www.indiapost.gov.in/Financial/pages/content/post-office-saving-schemes.aspx | HTTP 404 |
| `pmkisan` | https://pmkisan.gov.in/ | TLS certificate error — could not open |
| `pmfby` | https://pmfby.gov.in/ | HTTP 200 — homepage opened; rule text not verified |
| `eshram` | https://eshram.gov.in/ | HTTP 200 — homepage opened; rule text not verified |
| `pmsvanidhi` | https://pmsvanidhi.mohua.gov.in/ | HTTP 200 — homepage opened; rule text not verified |
| `pmvishwakarma` | https://pmvishwakarma.gov.in/ | HTTP 200 — homepage opened; rule text not verified |
| `mudra` | https://www.mudra.org.in/ | TLS certificate error — could not open |
| `standupindia` | https://www.standupmitra.in/ | HTTP 200 — homepage opened; rule text not verified |
| `pmegp` | https://kviconline.gov.in/pmegpeportal/pmegphome/index.jsp | DNS lookup failed — host not found |
| `pmay_u` | https://pmay-urban.gov.in/ | HTTP 200 — homepage opened; rule text not verified |
| `nsap` | https://nsap.nic.in/ | DNS lookup failed — host not found |

**Unverified sources:** all 15 rulesets. Reachable homepages do not confirm any age/income/occupation
condition; do not present these rules as verified. Replace or re-check the eight broken/unreachable
links (404, TLS, DNS) before the demo.

No personal data was used in this check.
