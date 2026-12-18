# Visual regression baselines

Committed PNG baselines are stored in this directory using the exact screenshot names emitted by `tests/visual/run.mjs`.

The first successful visual QA run creates candidate screenshots under `artifacts/screenshots`. Review the HTML report and the screenshot artifact before promoting any candidate to a baseline. To generate candidates locally, run:

```powershell
$env:UPDATE_VISUAL_BASELINE = "1"
npm run test:visual
```

Copy only reviewed PNGs from `artifacts/screenshots` into this directory and commit them. Subsequent runs compare pixels against these reviewed images and fail when more than 38% of pixels exceed the configured per-channel difference threshold.

A missing baseline is reported as "not established", not as a passing comparison.
