#!/usr/bin/env bash
# Runs the semantic module's self-check and unit tests. Usage: bash semantic/run_all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== self-check =="
python3 semantic/tools/check.py | tail -3
echo "== unit tests =="
python3 -m unittest discover -s semantic/tests
echo "All semantic checks passed."
