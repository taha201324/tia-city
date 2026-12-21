#!/usr/bin/env python3
"""Render-budget regression gate for the city showcase statistics (standard library only).

Reads artifacts/screenshots/city-showcase-stats.json and fails when a view exceeds its budget.
Budgets are generous (software rendering in CI) and exist to catch large regressions, such as a
culling path breaking and every tree or pedestrian being drawn again.
Usage: python3 tools/check_budgets.py [stats.json]
"""
import json
import sys
from pathlib import Path

BUDGETS = {"drawCalls": 1000, "triangles": 2_800_000, "lifeUpdateMs": 25.0}
path = Path(sys.argv[1] if len(sys.argv) > 1 else "artifacts/screenshots/city-showcase-stats.json")
data = json.loads(path.read_text())
views = data["views"] if "views" in data else data
failed = False
worst = {key: (0, "") for key in BUDGETS}
for name, stats in views.items():
    for key, limit in BUDGETS.items():
        value = stats.get(key)
        if value is None:
            continue
        if value > worst[key][0]:
            worst[key] = (value, name)
        if value > limit:
            print(f"[FAIL] {name}: {key} {value} exceeds budget {limit}")
            failed = True
for key, (value, name) in worst.items():
    print(f"[INFO] worst {key}: {value} ({name}) budget {BUDGETS[key]}")
sys.exit(1 if failed else 0)
