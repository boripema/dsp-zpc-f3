# Countersign: product

Countersign is the sign-off console for hiring decisions that agents propose. A screening agent proposes to invite
or reject each applicant. A recruiter checks the proposal and signs it with their name before a rejection letter
leaves. Later the recruiter, or an independent reviewer, can show which rule, and which version of a policy, decided
each step.

It is a course prototype (UvA DSP, group F3) on top of the F3 policy layer for the PAPRIKA workflow engine.
**All candidates, policies and decisions are synthetic.** That line stays on every screen.

## Who it is for

| Person | What they come to do | What they must never miss |
| --- | --- | --- |
| The recruiter (in the data: `recruiter:A. Jansen`) | Work through the proposals that wait, oldest first, and sign each one | Which policy versions the case was judged on, and that their own name goes under it |
| An independent reviewer | Decide a contested rejection without having signed it | Who signed, when, and on which versions |
| The company that runs the agents (stakeholder) | Prove afterwards which policy a decision followed. They call this "the hardest part" | That the proof is on the screen, not in someone's memory |

## The one promise

On every screen you can see **which policy version applied, and who signed**. A screen that hides either is wrong,
however good it looks.

## Principles

1. **A signature is given in the case, one case at a time.** There is no "sign all clear cases". A reviewer in our
   walkthrough said she would confirm clear cases unchecked; the design works against that. The queue has no sign
   action at all, the only way to a signature runs through the evidence, and "clear" is explained as "the rules did
   not send this for review", not as "this is fine".
2. **Versions are named, with what changed.** "v2 → v3" always comes with the policy's title and the rule that
   changed, old value first ("Objection days 28 → 21"), and what it means for this case (it keeps v2, or it is
   checked again).
3. **A person is named.** The signer is on every screen. A decision record names who signed and when.
4. **The agent proposes; it does not decide.** The interface says "agent proposes to reject", never "rejected",
   until a person has signed.
5. **Names are sealed and the seal is shown.** The non-bias policy hides the candidate's name from reviewers. The
   name is not in the data. The interface shows that it is hidden and cites the policy version that hides it.
6. **Nothing is typed by hand.** Every number, date and version is read from `src/snapshot.json`, which the policy
   layer writes. If the data does not say it, the screen does not say it.
7. **The evidence comes before the choice.** The three choices on the review screen, and the signature on the sign
   screen, open only after the evidence above them has been in view long enough to read; the screen lists what is
   still unseen. A miss by the agent is shown, not left to be found: what the CV says stands next to what screening
   counted, and a difference is flagged in words.
8. **What happens in this session stays in this session.** "Opened", a choice, a question and a signature given here
   are kept in the browser tab only. A record signed here is marked "signed in this session", is never mixed up
   with a record from the exported run, and is not checked by the policy layer. "Ask for more" is a design
   proposal: the policy layer has no step for it, and the screen says so.

## Screens

| Screen | State | What it answers |
| --- | --- | --- |
| Sign-off queue | built | What waits, oldest first; what the agent proposes; the score against the thresholds; why a case is clear or escalated; which version the cases keep and what moved while they waited |
| Case review | built | The score against both thresholds; per criterion the points, what the CV says, what screening counted and the rule; where the CV and screening differ; then confirm, change (with a note) or ask for more |
| Sign | built | Versions applied against versions now in effect; the letter as it will leave, with the reasons and the time to object; the named signer |
| Decision record | built | Which policy and version governed the decision, what evidence was used, who took the final action and when; then reasons, objection period, where each policy is kept, the steps and the checks |
| Policy library | built | Per policy: its versions next to each other with what changed per rule, owner, where it is kept, since when, what happens to a running case, the steps it governs, the waiting cases still on an older version; and all 14 steps with the ones that follow no policy |
| About the data | built | What the export is, which cases were added to the run and why, which records are examples, how time is shown, what this session keeps; and the switches for the wrong states |

"Find a case" in the top bar jumps to any case by its number.

## When something is wrong

| State | How to see it | What the screen must do |
| --- | --- | --- |
| The queue did not load | About the data → "Show the queue as not loaded" | Never look like an empty queue: no figure, no "0", no count in the navigation; say that nothing was signed or changed; offer "Try again" |
| Evidence is missing on a case | c07 | Say which field screening could not find, that no points were given and how many the rule allows; mark the score as low confidence |
| A record fails its checks | Decision records → "Examples of what the checks catch" | Say so above everything else on the full record; name what the check found; show a missing signer as missing |

The two changed records are examples, not cases that happened: they are listed apart, labelled on every screen, and
never counted among the decision records. `c09` was added to the run for the review task: the case says only "Added
for testing"; why it was added is on "About the data", so the screen does not give the answer away.

## Words

- English, short, plain. Say what happened and to whom: "c01 has waited 2 h 12 min".
- Policy titles as the policy gives them. Sections as "section 6.1". Versions as "v2".
- A status is a word, never a colour alone: "Escalated", "Clear", "Not opened", "low confidence".
- No praise, no urgency, no exclamation marks. This is a place where someone puts their name under a decision
  about another person.

## What it is not

- Not a dashboard of how well the agents do. One figure per screen, and it is a count of work, not a score.
- Not a place to decide quickly. Speed comes from the list being in order and the evidence being next to the rule.
- Not proof of identity. The record shows which policy versions were bound to which steps; it does not prove who
  pressed the button (see `policy-layer/DEMO.md`, section 2). The interface must not suggest more than that.
