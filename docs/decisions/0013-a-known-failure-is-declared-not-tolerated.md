# 0013. A known failure is declared, not tolerated

Status: accepted. Date: 2026-09-07. Amends 0004.

## Context

ADR 0004 made the balance harness the test suite, and the techniques change
landed measuring a gap it could not close: two rows say no technique class
sweeps the population and no breed's technique list is a costume, and both
read ~0 because the creature goes broke around month 19 of a 64-month life and
fights its whole career knowing only its innate blow. The rows are correct.
The game does not let a creature reach what they measure, and fixing that is a
balance pass on the ladder (#16), not something the change that found it can
do.

The change's own design said to commit the failing snapshot as-is and leave CI
red. That is honest and it does not work. A red `main` is not a signal, it is
noise: the next genuine regression looks exactly like the failure everyone has
learned to scroll past, and the branch cannot land at all without someone
overriding a gate by hand every time.

The harness could not tell the two apart. `report` failed the run if any
assertion failed, and had no way to say "this row names a target we know we
miss, a human has looked at it, and it is tracked."

## Decision

**A known failure is declared in one file, with an issue, and the declaration
is itself checked.**

`src/harness/known-failures.ts` lists rows the game knowingly does not meet.
A declared row does not fail the run. Everything else about it is unchanged:
`targets.ts` still holds the threshold, the printed line still says
`passed: false` with the real observed value, the snapshot still records
`passed: false`, and the balance table in AGENTS.md still says the row is
failing and at what. Nothing is rewritten to look better than it is.

These are the semantics of `pytest.mark.xfail(strict=True)`, and the list is
allowed to exist only because all four of these hold:

1. **A declared row that gets worse fails the run.** The declared value is the
   worst reading still accepted. Which direction is "worse" is read off the
   bound the row missed, so it works for one-sided and two-sided rows alike.
2. **A declared row that starts passing fails the run.** The declaration has
   to be deleted in the commit that fixes it, so a waiver cannot outlive its
   bug.
3. **A declaration naming a row nothing reports fails the run.** Checked over
   a whole run, since each mode only produces its own rows.
4. **Every entry names an issue.** A gap nobody is tracking is a gap nobody
   fixes, and this is the whole of what separates the list from lowering the
   bar.

Adding an entry is a deliberate, human decision about the game. It is not a
way to get past a red run: if a change you are making turns a row red, fix the
change.

## Consequences

- `main` is green again, and a red run means something once more.
- The two technique rows land declared, tracked in #16, and visible as
  failures in the snapshot, in the balance table, and in the harness output.
- The list is a smell. A test asserts it stays at most three entries: not a
  design limit, a trigger for a conversation. If the game is missing four
  design targets at once, the answer is not a longer list.
- This does not weaken the gate against the case it exists for. A row that
  breaks and is not declared still fails, exactly as before.
