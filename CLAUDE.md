# DSP group F3: rules for every agent working in this repo

## The plan

Our plan lives in two places that sync every minute:

- **GitHub issues** in this repo. One issue = one task.
- **The Google Sheet "Plan"** in the shared Drive folder "DSP F3", for people who do not use GitHub.

To keep them from drifting apart:

1. Task, milestone, owner, status and the "Done when" line can be changed in either place; the other place follows within a minute. Status: To do (open), Doing (open + label `doing`), Done (closed).
2. A deadline belongs to its milestone. To move a task's deadline, give it another milestone. Do not change a milestone's date without asking the team.
3. Every task has one owner, one milestone, and a line `Done when: <something anyone can check>` in the description.
4. Never delete a task. Close it when it is done, or close it with a comment saying why it is dropped.
5. Before creating a task, search the open and closed issues for one that already covers it.
6. One milestone per deadline. Do not add milestones without asking the team.
7. New tasks from the Sheet go in its "New task" tab; the sync turns them into issues.

Example of creating a task from the command line:

```
gh issue create --title "Write section 3: related work" --milestone "Report draft" \
  --assignee <login> --body "Done when: section 3 cites peer-reviewed sources, each tied to a decision"
```

GitHub logins: boripema = Bor, jaspervalk = Jasper, Hanna14149389 = Hanna, xiealexys-u = Alexis, mincih = Maggie.

## Course rules that bind every task

- Every empirical claim in the report cites primary evidence we collected (participant ID and date, appendix figure, or FigJam/Figma frame ID).
- No data from people outside the team before written ethics approval. Data collected without it is not marked.
- Collected data (notes, consent forms, recordings) goes on SURFdrive or UvA Research Drive, never in this repo.
- Every AI use goes in the AI usage log with date, tool, purpose and what was kept. Export your own transcripts.

## Sync code

`planning/plan-sync.gs` is the Apps Script inside the Sheet. Test the sync rules with `node planning/plan-sync.test.js`.
