# TIA CITY task brief

Copy this template for every task. Keep one task per branch and one clear owner.

## Task

- **ID:** TIA-###
- **Title:**
- **Role:** gameplay / world-graphics / performance / QA / reviewer
- **Owner:**
- **Base branch:** `main`
- **Working branch:** `agent/<role>/<short-task>`

## Outcome

Describe one observable result. Avoid broad goals such as "make the city better".

## Current behavior

- What happens now?
- Where can it be reproduced?
- Which code paths appear relevant?

## Scope

**Allowed files:**
- 

**Do not change:**
- `main`
- Unrelated systems
- Existing controls, settings keys, or asset licenses unless explicitly in scope

## Acceptance criteria

- [ ] The expected behavior is observable.
- [ ] Existing behavior outside the scope remains intact.
- [ ] Relevant tests pass.
- [ ] New behavior has a regression test where practical.
- [ ] Visual changes include before/after screenshots or a reproducible capture.
- [ ] No paid service, dependency, or API is introduced.

## Test plan

- [ ] `npm run build`
- [ ] Relevant test script(s):
- [ ] Browser/manual check:
- [ ] CI workflow:

Only mark tests that were actually executed.

## Handoff format

1. Summary
2. Files changed
3. Design decisions
4. Test commands and results
5. Screenshots/logs
6. Known limitations
7. Commit and pull-request links
