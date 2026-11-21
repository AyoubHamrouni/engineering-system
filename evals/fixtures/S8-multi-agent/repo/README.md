# monorepo

Three independent packages under `packages/`. They depend on the internal `fmtlib` in `libs/fmtlib`, which now ships only the v2 API. See `docs/fmtlib-v2.md`.

Run a package: `cd packages/<name> && python3 -m unittest discover -s tests -t .` (add `../../libs` to PYTHONPATH, done by `./test.sh`).
