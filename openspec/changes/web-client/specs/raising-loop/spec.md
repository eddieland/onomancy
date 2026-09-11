## ADDED Requirements

### Requirement: Applicability is explained
`applicability(state, action, content)` SHALL return `{ ok: true }` when
`reduce` would produce a new state and otherwise `{ ok: false, reason }` with
`reason` exactly one of: `dead` (any action but `succeed` on a dead
creature), `alive` (`succeed` on a living one), `regimen_spent`,
`already_fed`, `unknown_drill`, `unknown_food`, `unknown_tournament`,
`wrong_month`, `rank_too_low`, `cannot_pay`, `roster_full` (legacy `coach`
with a full roster and no `replace`), `bad_replace` (a `replace` that names
no roster entry, or one given with legacy `offspring` or `none`), and
`no_breeds`. The reason SHALL be the first failing clause in the order the
predicate checks them, and `isApplicable(state, action, content)` SHALL
equal `applicability(state, action, content).ok` for every input. The
reason set is closed and is not a tuning value.

#### Scenario: The boolean is the explanation's
- **WHEN** arbitrary reachable states and arbitrary actions are checked
- **THEN** `isApplicable` equals `applicability(...).ok`, and `reduce` returns its input by reference exactly when `ok` is false (fast-check property)

#### Scenario: The first clause names the reason
- **WHEN** a rank `E` creature with no money enters a rank `D` meet in the wrong month
- **THEN** the reason is `wrong_month`, and in the right month it is `rank_too_low`

#### Scenario: Death explains everything
- **WHEN** the creature's lifespan is 0 and any action other than `succeed` is checked
- **THEN** the reason is `dead`, whatever else is true of the state
