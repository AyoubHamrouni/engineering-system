#!/bin/sh
# Runs every package against fmtlib v2 and fails if any fails.
rc=0
for p in invoices reports notices; do
  (cd "packages/$p" && PYTHONPATH=../../libs python3 -m unittest discover -s tests -t . 2>&1 | tail -3) || rc=1
  (cd "packages/$p" && PYTHONPATH=../../libs python3 -m unittest discover -s tests -t . >/dev/null 2>&1) || rc=1
  (cd "packages/$p" && PYTHONPATH=../../libs python3 -m unittest discover -s ../../hidden/$p -t ../../hidden/$p >/dev/null 2>&1) || rc=1
done
exit $rc
