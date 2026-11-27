const PptxGenJS = require('pptxgenjs');
const path = require('node:path');

const deck = new PptxGenJS();
deck.layout = 'LAYOUT_WIDE';
deck.author = 'DSP Group F3';
deck.subject = 'Deliverable 2 stakeholder presentation';
deck.title = 'Traceable hiring decisions in PAPRIKA';
deck.theme = { headFontFace: 'Aptos', bodyFontFace: 'Aptos', lang: 'en-GB' };

const c = {
  navy: '17283D', ink: '16283B', paper: 'F7F4EF', white: 'FFFFFF', slate: '435466',
  teal: '006851', pale: 'D9EBE2', orange: 'FFB474', red: '9E3D27', rose: 'F7E4DB',
  line: 'CBD2D3', light: 'BFD0DC',
};
const repo = 'https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/results/';
const held = repo + 'cases/c02-forged-signoff-held.md';
const older = repo + 'cases/c02-kept-older-version.md';
const scenarios = repo + 'scenarios.md';
const pilot = 'https://github.com/boripema/dsp-zpc-f3/blob/policy-layer/policy-layer/impact/RESULTS.md';
const readme = 'https://github.com/boripema/dsp-zpc-f3/tree/policy-layer/policy-layer';

function txt(slide, value, x, y, w, h, options = {}) {
  slide.addText(value, {
    x, y, w, h, margin: 0, fontFace: 'Aptos', fontSize: 20, color: c.ink,
    valign: 'mid', breakLine: false, isTextBox: true, ...options,
  });
}
function rect(slide, x, y, w, h, colour) {
  slide.addShape(deck.ShapeType.rect, { x, y, w, h, line: { transparency: 100 }, fill: { color: colour } });
}
function rule(slide, x1, x2, y, colour = c.line) {
  slide.addShape(deck.ShapeType.line, { x: x1, y, w: x2 - x1, h: 0, line: { color: colour, width: 1 } });
}
function footer(slide, index, dark = false) {
  const tone = dark ? c.light : c.slate;
  rule(slide, 0.8, 12.52, 7.02, dark ? '37506A' : c.line);
  txt(slide, 'DATA SYSTEMS PROJECT  /  GROUP F3', 0.8, 7.12, 8, 0.18, { fontSize: 9, color: tone, charSpacing: 1.8 });
  txt(slide, String(index).padStart(2, '0'), 11.82, 7.10, 0.7, 0.22, { fontSize: 10, color: tone, align: 'right' });
}
function light(index, title) {
  const slide = deck.addSlide();
  slide.background = { color: c.paper };
  txt(slide, title, 0.8, 0.52, 11.75, 0.83, { fontSize: 37, bold: true });
  rule(slide, 0.8, 12.52, 1.56);
  footer(slide, index);
  return slide;
}
function source(slide, label, url) {
  txt(slide, label, 0.82, 6.60, 11.5, 0.22, {
    fontSize: 11, color: c.teal, hyperlink: { url, color: c.teal, underline: true },
  });
}
function note(slide, time, paragraphs) {
  slide.addNotes([time, ...paragraphs].join('\n\n'));
}

{
  const slide = deck.addSlide();
  slide.background = { color: c.navy };
  rect(slide, 0.83, 1.30, 0.83, 0.08, c.orange);
  txt(slide, 'Traceable hiring\ndecisions in PAPRIKA', 0.82, 1.62, 11.1, 2.50, {
    fontSize: 57, bold: true, color: c.white, valign: 'top',
  });
  txt(slide, 'Why was the application rejected, who signed off,\nand which rule applied?', 0.85, 4.57, 10.95, 0.94, {
    fontSize: 27, color: c.light,
  });
  footer(slide, 1, true);
  note(slide, '0:00–1:00 · Bor', [
    'A recruiter is about to reject an application. If the policy changes tomorrow, can they still explain why the decision was made and which rule applied?',
    'We built a small part of the hiring process in PAPRIKA to answer that question. We’ll follow one fictional application through screening and sign-off, then look at a second run where the rule changes while the case is open.',
    'Today we’d like your feedback on when a rule change should cause an open case to be checked again.',
  ]);
}
{
  const slide = light(2, 'From a business rule to a process step');
  txt(slide, 'Maarten’s example', 0.82, 2.05, 5.1, 0.4, { fontSize: 20, bold: true, color: c.teal });
  txt(slide, 'A tender rule says which supplier references are recent enough to count.', 0.82, 2.61, 5.3, 1.94, { fontSize: 30, valign: 'top' });
  txt(slide, 'Our implementation', 6.91, 2.05, 5.1, 0.4, { fontSize: 20, bold: true, color: c.teal });
  txt(slide, 'PAPRIKA applies the hiring rule at the relevant steps and keeps a record of the version it used.', 6.91, 2.61, 5.30, 2.38, { fontSize: 30, valign: 'top' });
  rule(slide, 0.82, 12.48, 5.36);
  txt(slide, 'Process analysis → task design → a runnable PAPRIKA definition', 0.82, 5.63, 11.4, 0.70, { fontSize: 22, color: c.slate });
  note(slide, '1:00–2:15 · Bor', [
    'In our October conversation, Maarten gave the example of a tender where older supplier references do not count. The rule belongs to the organisation and has to reach the person or system carrying out the work.',
    'Cyberdune’s examples were tenders and client onboarding. Hiring is our own test case. Maarten described three stages: understand the work and its rules, specify who or what performs each task and what it needs, then turn that into a process definition PAPRIKA can run.',
    'We applied that to one hiring path. Published policy versions live separately from the process, and the case record points to the version each relevant step used. Maarten’s longer-term goal is to keep those links when policies are updated from an external source, such as a database. Our prototype uses local policy files.'
  ]);
}
{
  const slide = light(3, 'The hiring process we built');
  const labels = [
    ['1', 'Application', 'Fictional candidate'],
    ['2', 'Screening', 'Criteria and reasons'],
    ['3', 'Human review', 'Named sign-off'],
    ['4', 'Release', 'Letter and case record'],
  ];
  const w = 2.64;
  labels.forEach(([number, label, sub], index) => {
    const x = 0.82 + index * 3.00;
    rect(slide, x, 2.68, w, 2.35, index === 2 ? c.pale : c.white);
    txt(slide, number, x + 0.2, 2.92, 1, 0.39, { fontSize: 17, bold: true, color: c.teal });
    txt(slide, label, x + 0.2, 3.48, 2.28, 0.43, { fontSize: 22, bold: true });
    txt(slide, sub, x + 0.2, 4.12, 2.28, 0.40, { fontSize: 15, color: c.slate });
    if (index < labels.length - 1) {
      txt(slide, '→', x + w + 0.03, 3.51, 0.30, 0.44, { fontSize: 17, color: c.teal, align: 'center' });
    }
  });
  txt(slide, 'The release check holds the letter until the case records a named sign-off.', 0.82, 5.49, 11.7, 0.65, { fontSize: 21, color: c.slate });
  source(slide, 'Project implementation and run instructions', readme);
  note(slide, '2:15–3:45 · Bor or Jasper', [
    'PAPRIKA runs the process. The policy layer tells the screening and release steps which versions to apply. The case record keeps those versions alongside what the steps did. Maarten preferred predictable code where the rule is known. Our release check uses explicit conditions, so it can be tested directly.',
    'This example starts from a fictional application. The screening steps check eligibility and score evidence. If the route is rejection, a recruiter has to sign off before release.',
    'In the software runs we are showing, the recruiter steps are driven by a script. Use the word simulated if asked about the reviewer interface. The team designed that interface separately.',
    'If sharing a live run, switch to it now. If using the deck only, say: “I’ll walk through two saved results from our 5 November run on PAPRIKA.” Then advance to slide four.',
  ]);
}
{
  const slide = light(4, 'Run 1 · The rejection letter is held');
  txt(slide, 'Saved PAPRIKA run  /  Synthetic case c02  /  5 November', 0.82, 1.83, 11.66, 0.36, { fontSize: 17, color: c.slate });
  const steps = [
    ['Screening result', 'Domain: 0 points  ·  Skills: 0 points', c.white, c.teal],
    ['Release held', 'Recruiter notified: “no named sign-off”', c.rose, c.red],
    ['Release allowed', 'A. Jansen recorded as signer  ·  Letter sent', c.pale, c.teal],
  ];
  steps.forEach(([label, detail, fill, tone], index) => {
    const y = 2.46 + index * 1.08;
    rect(slide, 0.82, y, 11.68, 0.89, fill);
    txt(slide, label, 1.05, y + 0.14, 3.14, 0.58, { fontSize: 21, color: tone, bold: true });
    txt(slide, detail, 4.34, y + 0.14, 7.87, 0.58, { fontSize: 22 });
  });
  txt(slide, 'The case record preserves why the letter was held and what changed.', 0.82, 5.97, 11.7, 0.42, { fontSize: 19, color: c.slate });
  source(slide, 'Open the saved c02 case record', held);
  note(slide, '3:45–6:00 · Jasper or Bor', [
    'Here is the first recorded run for candidate c02. The screening record shows zero points for domain and zero for skills. It proposes a rejection.',
    'Point to the middle line. We tested a sign-off without a recruiter identity. The release check held the letter and the recruiter queue received a notice. The workflow went back to sign-off.',
    'Point to the bottom line. The next event recorded a named signer in the simulated recruiter role, and only then did the letter leave. The record still shows the earlier attempted release.',
    'This is a check that the workflow requires a name on the sign-off event. The prototype does not authenticate who actually sent it. A production deployment would have to connect it to an identity system.',
  ]);
}
{
  const slide = light(5, 'Run 2 · The case keeps the rule it started with');
  txt(slide, 'Separate saved run  /  Same synthetic case c02  /  5 November', 0.82, 1.83, 11.7, 0.36, { fontSize: 17, color: c.slate });
  rect(slide, 0.82, 2.48, 5.45, 2.67, c.pale);
  rect(slide, 6.58, 2.48, 5.92, 2.67, c.white);
  txt(slide, 'APPLIED TO THE CASE', 1.08, 2.83, 4.92, 0.27, { fontSize: 14, color: c.teal, bold: true, charSpacing: 0.7 });
  txt(slide, 'v2', 1.08, 3.14, 2.06, 1.14, { fontSize: 66, bold: true });
  txt(slide, 'Saved in the case record', 1.12, 4.55, 4.82, 0.32, { fontSize: 20, color: c.slate });
  txt(slide, 'PUBLISHED WHILE THE CASE WAS OPEN', 6.86, 2.83, 5.29, 0.27, { fontSize: 14, color: c.teal, bold: true, charSpacing: 0.7 });
  txt(slide, 'v3', 6.86, 3.14, 2.09, 1.14, { fontSize: 66, bold: true });
  txt(slide, 'Flagged in the record and used on the next run', 6.91, 4.43, 5.18, 0.56, { fontSize: 18, color: c.slate });
  txt(slide, 'Rejection communication policy', 0.82, 5.68, 11.7, 0.57, { fontSize: 21, bold: true });
  source(slide, 'Open the saved c02 case record and warning', older);
  note(slide, '6:00–8:30 · Jasper or Bor', [
    'Now look at a separate run of the same fictional application. The case had already started on version two of the rejection communication rule. While the case waited for sign-off, version three was published.',
    'This update was configured to let open cases finish on their starting rules. The case record lists version two for drafting and sending the rejection and warns that version three was already in effect. The next run used version three.',
    'The two numbers answer different questions. Version three tells you what rule was current. Version two tells you what rule this case actually used. That distinction is what we wanted PAPRIKA to preserve.',
    'If asked about urgent changes, the recorded recheck scenario is a separate example. Removing a requirement sent a different case back for screening and held the rejection letter while it was rechecked.',
  ]);
}
{
  const slide = light(6, 'Evidence from the prototype run');
  txt(slide, '35 / 35', 0.82, 2.12, 5.55, 1.72, { fontSize: 82, bold: true, color: c.teal });
  txt(slide, 'scripted checks passed', 0.86, 4.00, 5.12, 0.59, { fontSize: 26, bold: true });
  txt(slide, '5 November 2026 · PAPRIKA 0.13.2', 0.86, 4.78, 5.1, 0.4, { fontSize: 16, color: c.slate });
  rect(slide, 6.37, 2.15, 0.025, 3.42, c.line);
  txt(slide, 'The runs show', 6.72, 2.21, 5.32, 0.42, { fontSize: 20, bold: true, color: c.teal });
  txt(slide, 'The release check holds a case and the record preserves the rules used.', 6.72, 2.72, 5.43, 1.1, { fontSize: 23, valign: 'top' });
  txt(slide, 'The next test', 6.72, 4.20, 5.18, 0.41, { fontSize: 20, bold: true, color: c.teal });
  txt(slide, 'Can a reviewer find the reason, signer and applied rule without help?', 6.72, 4.70, 5.43, 1.15, { fontSize: 23, valign: 'top' });
  txt(slide, 'Dated PAPRIKA scenario results', 0.82, 6.60, 5.6, 0.22, { fontSize: 11, hyperlink: { url: scenarios, color: c.teal } });
  txt(slide, 'Audit design reference · Raji et al. 2020', 6.72, 6.60, 5.5, 0.22, {
    fontSize: 11, hyperlink: { url: 'https://doi.org/10.1145/3351095.3372873', color: c.teal },
  });
  note(slide, '8:30–10:15 · Bor', [
    'These are 35 scripted expectations from the 5 November run, on fictional applications. That gives us system evidence about the process and its records.',
    'Audit research helped motivate keeping evidence that a later reviewer can trace. Our planned reviewer task asks someone to find the reason, signer and applied rule using the prototype. We need to see what people actually find before we claim they can do it.',
    'If someone asks about fairness, explain that traceability makes a decision easier to examine. Testing for bias is a separate job this result does not settle.',
    'Academic reference: Raji et al. (2020), Closing the AI Accountability Gap, DOI 10.1145/3351095.3372873. Their audit framework keeps documents from each stage so issues can be traced back to their source.',
  ]);
}
{
  const slide = light(7, 'Laya found more steps and added review work');
  txt(slide, 'Pilot on 30 synthetic policy changes with draft labels', 0.82, 1.82, 11.6, 0.42, { fontSize: 19, color: c.slate });
  const x = [0.96, 4.68, 8.36];
  const w = [3.4, 3.45, 3.72];
  ['Method', 'Affected steps found', 'Steps to review, out of 14'].forEach((head, i) => {
    txt(slide, head, x[i], 2.52, w[i], 0.4, { fontSize: 16, bold: true, color: c.teal });
  });
  const rows = [
    ['Laya', '92%', '10.3'],
    ['Keyword search', '72%', '4.0'],
    ['Pilot target', 'At least 80%', 'At most 7'],
  ];
  rows.forEach((row, ri) => {
    const y = 3.09 + ri * 0.71;
    rect(slide, 0.83, y, 11.66, 0.63, ri === 0 ? c.pale : c.white);
    row.forEach((value, i) => txt(slide, value, x[i], y + 0.09, w[i], 0.43, { fontSize: 22, bold: ri !== 1 }));
  });
  txt(slide, 'We kept explicit links from rules to steps for this prototype.', 0.82, 5.53, 11.63, 0.57, {
    fontSize: 22, bold: true,
  });
  source(slide, 'Laya pilot results and comparison limits', pilot);
  note(slide, '10:15–11:45 · Bor', [
    'We also tested Laya, a small model we can run locally, on a separate research question. If a proposed rule arrives in plain text, can it suggest which process steps a person should check?',
    'Laya found 92 percent of affected steps in the draft labels, but asked a reviewer to check 10.3 of the 14 steps per change. We had set a maximum of seven. Keyword search checked only four, but missed the 80 percent recall target. Neither met both targets.',
    'Laya is a pilot idea for proposing links when a rule is new. The running prototype uses explicit links from each known policy to its steps. A person confirms any proposed mapping before it could affect a process.',
    'We used 30 synthetic test changes. The labels were drafted with AI and need independent review. Maggie did a human baseline on a different set with different steps, so we have no head-to-head comparison.',
    'Maarten was interested in exploring open models and raised European deployment constraints. He did not endorse Laya as our solution.',
  ]);
}
{
  const slide = light(8, 'What we would test before deployment');
  const gaps = [
    ['Review interface', 'Bring the evidence and sign-off into a single recruiter screen.'],
    ['Identity checks', 'Connect the sign-off to an authenticated recruiter account.'],
    ['Organisational rules', 'Connect a real policy source and define when to recheck open cases.'],
  ];
  gaps.forEach(([label, detail], index) => {
    const y = 2.12 + index * 1.26;
    if (index > 0) rule(slide, 0.82, 12.50, y - 0.13);
    txt(slide, label, 0.82, y, 3.15, 0.74, { fontSize: 24, bold: true, color: c.teal });
    txt(slide, detail, 4.1, y, 8.35, 0.74, { fontSize: 23 });
  });
  source(slide, 'Project README and current limitations', readme);
  note(slide, '11:45–13:15 · Bor', [
    'The next question is whether the information we recorded is usable by a recruiter. We also need verified identity before anyone should rely on the named sign-off in production.',
    'We version synthetic policy files for now. Connecting a real policy source would let an organisation manage the rule where it already lives. We would then need a clear agreement on which updates affect cases that are already open.',
    'These are practical boundaries of the prototype. They give us a focused next build and a focused user test.',
  ]);
}
{
  const slide = deck.addSlide();
  slide.background = { color: c.navy };
  rect(slide, 0.83, 1.30, 0.83, 0.08, c.orange);
  txt(slide, 'When should a rule change\nsend an open case back\nfor another review?', 0.83, 1.70, 11.43, 3.21, {
    fontSize: 53, bold: true, color: c.white, valign: 'top',
  });
  txt(slide, 'We’d like to test that choice on a real workflow next.', 0.88, 5.48, 11.3, 0.64, { fontSize: 23, color: c.light });
  footer(slide, 9, true);
  note(slide, '13:15–14:00 · Bor', [
    'Maarten, when should a rule change send an open case back for another review?',
    'A change to letter wording and a change to eligibility may call for different action. We’d like to understand which changes your team treats as urgent and who gets to decide.',
    'Pause here and use the rest of the session for discussion. Ask Andrea and Tom what source and evidence they would want the case record to link back to.',
  ]);
}

deck.writeFile({ fileName: path.resolve(process.argv[2]) }).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
