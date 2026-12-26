# TIA CITY — Shared AI Contributor Rules

These rules apply to every human or AI contributor working in this repository.

## Project baseline

- TIA CITY is an existing browser-based, first-person 3D city project built with native JavaScript modules and Three.js.
- Preserve the current first-person camera approach: do not add visible player hands or a body model unless the project owner explicitly requests it.
- Read `README.md`, `AUTONOMOUS_PROGRESS.md`, and the relevant sections of `docs/GRAPHICS_STATUS.md` before making a change.
- Inspect the current source before trusting documentation. The code and `package.json` are the source of truth when documentation differs.
- Preserve the current project identity, repository, default branch, controls, save keys, and existing working features.

## Branch and collaboration rules

- Never commit directly to `main` or force-push.
- Work on one task per feature branch, created from the latest `main`.
- Use branch names such as `agent/gameplay/<task>`, `agent/world/<task>`, `agent/performance/<task>`, or `agent/qa/<task>`.
- One contributor owns a task branch. Do not have multiple agents edit the same files at the same time.
- Before editing, state the task, intended files, dependencies, and tests. If the task overlaps another branch, coordinate first.
- Keep changes small and reviewable. Do not bundle unrelated refactors or formatting sweeps.
- A task is not complete until its diff, test results, and known limitations are reported.
- A pull request may be merged only when the project owner has explicitly authorized merging, the target is the intended branch, the diff has been reviewed, and required checks pass. An explicit standing authorization from the owner may cover routine, non-destructive development PRs.
- Never rely on standing authorization for deleting data or branches, rewriting history, changing repository access or security settings, changing billing, publishing secrets, deploying to an external service, or making other destructive/high-impact changes. Those require specific approval.
- Never bypass required checks, branch protections, merge conflicts, or repository policy.

## Code and runtime rules

- Follow the existing JavaScript module style and Three.js version already installed.
- Keep simulation state separate from render-only state where practical. Avoid frame-rate-dependent movement; clamp large frame deltas and use the existing fixed-step simulation patterns where appropriate.
- Dispose geometries, materials, textures, event listeners, render loops, and workers when their lifecycle ends.
- Provide fallback behavior for assets, WebGL/WebGPU capability, and loading failures. Do not make WebGPU mandatory; WebGL2 remains the supported baseline.
- Avoid unnecessary dependencies. Do not add a package, service, domain, paid account, subscription, API billing, or hosted backend without explicit approval.
- Never put credentials, API keys, personal data, or secrets in source files, commits, issues, screenshots, or prompts.
- Do not silently change controls, localStorage keys, save formats, or public-facing URLs.

## 3D assets and rights

- Prefer procedural or already bundled assets.
- Before adding an external model, texture, sound, font, or image, verify its license and source.
- Record required credits and license text in the repository.
- Do not copy protected assets, characters, maps, music, logos, or other material from commercial games.

## Performance and quality

- Measure before claiming an FPS, draw-call, triangle, memory, or load-time improvement.
- Include the test environment and measurement method with every performance claim.
- Keep the low/economy graphics preset functional on integrated GPUs and software-rendered CI.
- Avoid unbounded entity counts, per-frame allocations, excessive draw calls, and expensive post-processing on low presets.
- Preserve the existing CI workflows and visual baselines unless a task explicitly requires updating them.

## Current local commands

Use only commands that exist in the current `package.json`; verify the package scripts before relying on documentation.

- `npm run build`
- `npm run test:collision`
- `npm run test:smoke`
- `npm run test:tower`
- `npm run test:tower:visual`

Run the narrowest relevant tests first, then the broader checks that the environment can support. Report skipped tests honestly.

## Required completion report

Every contributor must return:

1. Summary of the change and why it was needed.
2. Exact files changed.
3. Tests actually run, with pass/fail results.
4. Screenshots or logs when visual behavior changed.
5. Known limitations, unverified behavior, and follow-up work.
6. Branch name and pull-request URL, when available.

The project owner is the final authority. AI contributors may act within the owner's explicit or standing authorization, but must obey all safeguards above.
