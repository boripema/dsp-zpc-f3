
## C0 map default (human signs every rejection)
Agents alone can reject a candidate: False
Minimal coalitions able to reject: Communication agent + Recruiter + Screening agent
| Actor | Shapley | Banzhaf | Gatekeeper | Usability |
|---|---|---|---|---|
| Candidate | 0.00 | 0.00 | 0.09 | 0.02 |
| Communication agent | 0.33 | 0.33 | 0.26 | 0.12 |
| Recruiter | 0.33 | 0.33 | 0.09 | 0.13 |
| Screening agent | 0.33 | 0.33 | 0.56 | 0.73 |

## C1 auto-reject failed knock-outs
Agents alone can reject a candidate: True
Minimal coalitions able to reject: Communication agent + Screening agent
| Actor | Shapley | Banzhaf | Gatekeeper | Usability |
|---|---|---|---|---|
| Candidate | 0.00 | 0.00 | 0.09 | 0.02 |
| Communication agent | 0.50 | 0.50 | 0.26 | 0.15 |
| Recruiter | 0.00 | 0.00 | 0.00 | 0.11 |
| Screening agent | 0.50 | 0.50 | 0.66 | 0.72 |

## C2 C1 + auto-reject clear fails
Agents alone can reject a candidate: True
Minimal coalitions able to reject: Communication agent + Screening agent
| Actor | Shapley | Banzhaf | Gatekeeper | Usability |
|---|---|---|---|---|
| Candidate | 0.00 | 0.00 | 0.08 | 0.02 |
| Communication agent | 0.50 | 0.50 | 0.24 | 0.14 |
| Recruiter | 0.00 | 0.00 | 0.00 | 0.09 |
| Screening agent | 0.50 | 0.50 | 0.68 | 0.75 |

## C3 C0 + independent reviewer for contests
Agents alone can reject a candidate: False
Minimal coalitions able to reject: Communication agent + Recruiter + Screening agent
| Actor | Shapley | Banzhaf | Gatekeeper | Usability |
|---|---|---|---|---|
| Candidate | 0.00 | 0.00 | 0.09 | 0.02 |
| Communication agent | 0.33 | 0.33 | 0.26 | 0.12 |
| Recruiter | 0.33 | 0.33 | 0.09 | 0.13 |
| Reviewer | 0.00 | 0.00 | 0.00 | 0.01 |
| Screening agent | 0.33 | 0.33 | 0.56 | 0.73 |
