Zero-person recruitment · BPMN 2.0 · vacancy to offer

# Hiring Decision Map

The hiring process as a team of agents and two accountable humans would run it, at two levels of detail. The overview shows the standard hiring funnel. The detailed model breaks it open into 12 numbered decision points (D1–D12), coloured by type. Pick a slice below to see which part of the detailed model it covers.

Loading diagram…

## Candidate slices

Four ways to cut the process for the project. Click one to open the detailed model with that slice highlighted, and to filter the register.

## Decision register

The last column is a starting hypothesis for the delegation boundary, to test with Cyberdune. It is not a conclusion.

IDDecision · default ownerEffect on the candidateLegal hooksDelegation question · hypothesis

## Modelling choices

- **Two levels.** The overview is the general process to discuss with Cyberdune and use for context in Deliverable 1. The detailed model is for analysing the slice you choose. Each coloured overview step bundles the decision points shown in its label.
- **Reference model, not Cyberdune's current process.** Check in the client interview which of these tasks their agents already do and where their sign-off sits.
- **One candidate from "Application received" onwards.** The vacancy-level part runs once, and the flow after it shows the path of one applicant. A fuller model would use a multi-instance subprocess.
- **Every knock-out and score passes D7 in this map.** Whether an agent may skip that step is the delegation question itself, so the map keeps it open.
- **Decision log.** Every D-point is assumed to write the rule applied, the evidence used, the actor, a timestamp and the model or rule version. This record is what your 2-minute reconstruction criterion tests.
- **Legal hooks are pointers, not legal advice.** Under the Digital Omnibus (Regulation (EU) 2026/1744) the AI Act's Annex III duties apply from 2 December 2027. Full sources are in the [References](#references) below.

## References

APA 7 style. Legislation is linked to its permanent EUR-Lex or wetten.nl address. Check article numbers against the consolidated AI Act text, since the Digital Omnibus amended it.

### EU legislation

1. European Parliament & Council of the European Union. (2016). Regulation (EU) 2016/679 on the protection of natural persons with regard to the processing of personal data and on the free movement of such data (General Data Protection Regulation). *Official Journal of the European Union*, L 119, 1–88. [http://data.europa.eu/eli/reg/2016/679/oj](http://data.europa.eu/eli/reg/2016/679/oj)Used for: Art. 5(1)(c), 13–15, 22 — D1, D3, D4, D7, D11, D12
2. European Parliament & Council of the European Union. (2023). Directive (EU) 2023/970 to strengthen the application of the principle of equal pay for equal work or work of equal value between men and women through pay transparency and enforcement mechanisms. *Official Journal of the European Union*, L 132, 21–44. [http://data.europa.eu/eli/dir/2023/970/oj](http://data.europa.eu/eli/dir/2023/970/oj)Used for: Pay range for applicants, ban on pay-history questions — D10
3. European Parliament & Council of the European Union. (2024). Regulation (EU) 2024/1689 laying down harmonised rules on artificial intelligence (Artificial Intelligence Act). *Official Journal of the European Union*, L, 2024/1689. [http://data.europa.eu/eli/reg/2024/1689/oj](http://data.europa.eu/eli/reg/2024/1689/oj)Used for: Annex III(4)(a), Art. 9, 12–15, 26, 50, 86 — high-risk duties for recruitment systems
4. European Parliament & Council of the European Union. (2026). Regulation (EU) 2026/1744 of 8 July 2026 amending Regulation (EU) 2024/1689 and Regulations (EU) 2018/1139 and (EU) 2023/1230 as regards the simplification of the implementation of harmonised rules on artificial intelligence (Digital Omnibus on AI). *Official Journal of the European Union*, L, 2026/1744. [http://data.europa.eu/eli/reg/2026/1744/oj](http://data.europa.eu/eli/reg/2026/1744/oj)Used for: Annex III obligations apply from 2 December 2027

### Case law and guidance

1. Article 29 Data Protection Working Party. (2018). *Guidelines on automated individual decision-making and profiling for the purposes of Regulation 2016/679* (WP251rev.01). Endorsed by the European Data Protection Board. [https://ec.europa.eu/newsroom/article29/items/612053](https://ec.europa.eu/newsroom/article29/items/612053)Used for: What counts as meaningful human involvement — D6, D7
2. Court of Justice of the European Union. (2023). *OQ v Land Hessen (SCHUFA Holding AG)*, Case C-634/21, ECLI:EU:C:2023:957. [https://curia.europa.eu/juris/liste.jsf?num=C-634/21](https://curia.europa.eu/juris/liste.jsf?num=C-634/21)Used for: An automated score can itself be a decision under GDPR Art. 22 — D4, D7

### Dutch law and codes

1. *Algemene wet gelijke behandeling* \[General Equal Treatment Act\]. (1994). [https://wetten.overheid.nl/BWBR0006502](https://wetten.overheid.nl/BWBR0006502)Used for: Direct and indirect discrimination in selection criteria — D1, D3, D9
2. *Wet gelijke behandeling op grond van handicap of chronische ziekte* \[Equal Treatment on the Grounds of Disability or Chronic Illness Act\]. (2003). [https://wetten.overheid.nl/BWBR0014915](https://wetten.overheid.nl/BWBR0014915)Used for: Reasonable accommodation — D8
3. *Wet gelijke behandeling op grond van leeftijd bij de arbeid* \[Equal Treatment in Employment (Age Discrimination) Act\]. (2004). [https://wetten.overheid.nl/BWBR0016185](https://wetten.overheid.nl/BWBR0016185)Used for: Age-related criteria — D1
4. NVP. (2025). *NVP Sollicitatiecode* \[Recruitment code\]. Nederlandse Vereniging voor Personeelsmanagement & Organisatieontwikkeling. [https://www.nvp-hrnetwerk.nl/nl/sollicitatiecode](https://www.nvp-hrnetwerk.nl/nl/sollicitatiecode)Used for: Voluntary standard for candidate information and complaints — D9, D11

### Modelling standard

1. Object Management Group. (2011). *Business Process Model and Notation (BPMN), Version 2.0*. [https://www.omg.org/spec/BPMN/2.0/](https://www.omg.org/spec/BPMN/2.0/)Used for: Notation of both process models