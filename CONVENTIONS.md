# Engineering conventions

## Source of truth

- Persist complete row data in `dataset_rows`; `datasets.sample_json` is a preview only.
- Persist object-storage keys, never signed URLs, in the database.
- Use server-computed profiles for server-side SQL type decisions; never trust client-supplied profile metadata.
- Treat browser state as a working copy until saved.

## Security

- Every end-user API route declares `access = 'user'`.
- Every user-owned table has an explicit own-row policy in `hatchable.toml`.
- Verify dataset ownership before row reads, SQL execution, file access or analysis writes.
- SQL must remain read-only, allow-listed and parameterized. Never interpolate user-supplied SQL values or identifiers without validation/quoting.
- Do not expose database credentials or server environment values to Python/browser code.
- Keep original data objects private and mint short-lived signed URLs only after ownership checks.

## Analytics correctness

- Use deterministic calculations for numeric results; LLMs may explain computed facts but may not invent metrics.
- Label baseline algorithms honestly. Report train/test strategy and limitations.
- Never claim causation from correlation.
- Preserve reproducibility with deterministic random seeds where appropriate.
- Validate nulls, types, sample size and edge cases before computing metrics.

## Release workflow

1. Implement feature and failure states.
2. Run `dry_run_deploy`; resolve blocking errors and review warnings.
3. Deploy.
4. Exercise API paths with `run_function` where supported.
5. Exercise browser workflows in Chromium, including invalid inputs and empty states.
6. Update README verification notes and remaining limitations.

## Known current limitations

- SQL is a restricted subset, not a complete SQL dialect.
- Python package availability is limited to tested Pyodide packages; pandas and NumPy are verified.
- Browser Python execution has a cell timeout but no server-side CPU/memory quota enforcement.
- Original-file multipart storage requires a real authenticated browser test; JSON-only function tests cannot exercise multipart uploads.
- Public release requires a human visibility change in the project console.