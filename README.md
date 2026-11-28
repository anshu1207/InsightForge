# InsightForge

**AI-assisted data analytics workspace** — a working beta foundation for importing, profiling, preparing, querying, analyzing, modeling, visualizing and reporting on tabular data.

Live application: https://insightforge.hatchable.site  
Project console: https://hatchable.com/console/projects/insightforge

## Current capabilities

- CSV, TSV, JSON and Excel XLSX import; first-sheet XLSX ingestion.
- Dataset preview, client-side profiling, missing-value and duplicate checks.
- User-owned workspaces with dataset organization, 500-row chunked PostgreSQL persistence, contiguous-row finalization checks, server-computed profiles, paginated retrieval and private original-file storage.
- Editable data grid with search, paging, undo/redo and transformation lineage.
- Cleaning and feature engineering: duplicate/empty-row removal, mean/median/mode imputation, text trimming, IQR outlier removal, selected-column lowercase, numeric type conversion, min-max scaling, z-score standardization, date-part extraction, safe arithmetic-derived columns, schema-aware undo/redo and reusable validation rules (not-null, unique, min/max and allowed values).
- EDA: distributions, descriptive statistics with linearly interpolated quartiles, memory-bounded pairwise-complete Pearson correlations (first 25 numeric columns), field-level data-quality diagnostics (missingness, cardinality, mixed types, constant fields, possible identifiers flagged only on samples of at least 30 valid values, and skewness), interactive pivot tables, Welch t-test, one-way ANOVA, Tukey HSD post-hoc comparisons, Kruskal-Wallis, Mann-Whitney U and chi-square independence tests.
- CSV ingestion normalizes duplicate headers deterministically; JSON ingestion rejects non-object records before analysis.
- PostgreSQL-backed read-only SQL: SELECT, WHERE comparisons, GROUP BY, COUNT/SUM/AVG/MIN/MAX, ORDER BY and LIMIT, with saved queries and result CSV export. A separate SQL Studio join builder supports INNER and LEFT joins between two saved, user-owned datasets, selectable join keys and output columns, grouped dimensions and multiple COUNT/SUM/AVG/MIN/MAX measures, with a 1,000-row cap and saved analysis history. Arbitrary SQL joins, CTEs and writes remain disabled.
- Python notebook execution in a Web Worker using CPython/Pyodide, pandas and NumPy, with scikit-learn/SciPy/Matplotlib loaded on demand.
- ML Lab: ordinary least-squares and random-forest regression, binary logistic and random-forest classification with stratified holdout evaluation, balanced accuracy and stratified training cross-validation; K-nearest neighbors classification with fold-safe scaling and stratified cross-validation; random-forest regression with training-partition cross-validation; K-means clustering; moving-average forecast baseline; and a time-series benchmark with a selectable date/time column, automatic chronological sorting, and naive, moving-average, linear-trend and seasonal-naive methods with chronological rolling one-step holdout MAE/RMSE/sMAPE plus five-step forecasts.
- Interactive dashboard summaries and bar/line/pie/scatter charts; saved dashboard configurations.
- Saved analysis history and user-owned Python notebooks; CSV, XLSX, JSON and HTML report exports, plus browser print-to-PDF.
- Optional Gemini-assisted grounded analysis endpoint.

## Current beta limits

- Browser import is limited to 5 MB, 50,000 rows and 100 columns.
- Python executes in the user's browser worker, not on a server-side compute cluster. Pyodide and its packages load from the official CDN; the browser needs network access to that CDN.
- SQL is a restricted SELECT grammar over the active dataset, not a general database console. Cross-dataset joins use a separate structured INNER/LEFT join builder for two saved datasets, including grouped aggregations; arbitrary join SQL and multi-join queries are not enabled.
- ML algorithms are transparent baselines, not production AutoML. The time-series benchmark parses a user-selected date/time column and sorts oldest-to-newest; rows with invalid dates or missing targets are excluded. It uses a default seasonal period of 7 observations that must be changed to match the data cadence, and uses a rolling one-step holdout rather than a fixed-origin multi-step evaluation. Random-forest classification and KNN still need broader end-to-end validation on varied datasets. Validate assumptions, leakage, holdout strategy and metrics before business use.
- AI analysis requires a supported provider key or account AI credits. Deterministic analysis works without AI.
- Original-file multipart storage is implemented but still needs authenticated browser end-to-end verification.
- Project visibility is currently personal/private. Public launch requires changing visibility in the Hatchable console.

## Architecture and security

- Browser: `public/index.html`, `public/app.js`, `public/theme.css`, `public/vendor/xlsx.full.min.js`, `public/python-worker.mjs`.
- API: `api/datasets.js`, `api/dataset-rows.js`, `api/dataset-file.js`, `api/sql.js`, `api/sql-join.js`, `api/analysis-runs.js`, `api/dashboards.js`, `api/notebooks.js`, `api/workspaces.js`, `api/analyze.js`.
- Database: `workspaces`, `datasets`, `dataset_rows`, `dataset_files`, `analysis_runs`, `dashboards`, `notebooks`.
- User-facing endpoints require a signed-in end user. User-owned tables declare `read = "own"` and `write = "own"`; handlers also verify dataset ownership.
- Original files are stored in private object storage. The database stores keys, not long-lived signed URLs.
- SQL is allow-listed and parameterized; destructive statements and multiple statements are rejected. The structured join endpoint checks ownership of both datasets, validates join/group/aggregate columns against saved metadata, enforces numeric types for numeric aggregates, and only builds INNER/LEFT read-only joins.
- Python runs in a separate browser worker. It is not a server sandbox; it does not receive server environment variables or direct server database credentials.

## Verification status

Verified in the hosted browser/API environment: app navigation, CSV/XLSX import, Python worker initialization and pandas/NumPy execution, linear regression, random-forest regression, K-means, moving-average forecast, time-series benchmark code generation and date/time column selection through the ML Lab UI; the forecast calculations were checked against the built-in sample dataset, while final date-aware worker execution remains pending, binary logistic regression through the ML Lab UI, Welch t-test, one-way ANOVA, chi-square test, data-quality rule execution, SQL aggregation/filtering and destructive-query rejection, multi-dataset INNER/LEFT joins with unmatched-row preservation, duplicate-key fan-out, grouped cross-dataset aggregation with all five supported measures (COUNT/SUM/AVG/MIN/MAX), numeric-measure validation, grouped-mode UI toggling and selector population in the managed browser using fixture schemas, join analysis-history persistence, invalid-key and invalid-type rejection, missing-dataset denial, protected-route anonymous denial, dataset row persistence/pagination including a 50,000-row PostgreSQL batch write, server-computed profile finalization and last-page read-back, saved notebook API, dashboard configuration API, pivot tables, grid undo/redo, schema-aware feature-engineering undo/redo, transformation lineage and workspace lifecycle safeguards. Version 45–46 browser tests verified date-year extraction, calculated-column arithmetic, min-max scaling, z-score standardization, lowercase text conversion, transformation lineage entries and undo/redo correctly restoring and reapplying the derived-column schema. Chunked dataset persistence was API-tested end to end with batch writes, idempotent retry/overwrite behavior, server-side profile finalization, paginated read-back, incomplete-upload rejection, hidden-in-progress state, anonymous 401 enforcement and test-record cleanup. Statistical test selectors render in the hosted app; new Tukey/Kruskal/Mann-Whitney and cross-validation algorithms were separately checked against SciPy/scikit-learn synthetic-data routines, but still need full hosted-worker UI execution. Latest browser checks also verified field-level quality diagnostics, duplicate CSV header normalization, graceful rejection of malformed JSON, and a 50,000-row by 20-column CSV import with EDA rendering in about 8.5 seconds on the managed test browser. Authenticated API smoke tests on v37 verified dataset creation, metadata/profile retrieval, paginated row reads, PostgreSQL grouped aggregation, SQL history persistence, destructive-query rejection and dataset cleanup.

Still required before public production launch: two-account tenant-isolation test, multi-user concurrent-load testing, authenticated original-file upload/download end-to-end verification, hosted-worker execution of the date-aware time-series benchmark, new cross-validation and non-parametric tests, AI provider configuration test, SQL fuzzing and broader SQL-join edge-case testing, authenticated grouped-join browser end-to-end verification, broader random-forest classification/KNN validation, automated regression/accessibility/security suites, backup/restore drills and operational monitoring.

**Release position:** functional beta foundation. Not yet certified as production-ready enterprise software.

## Engineering roadmap

1. Analyst-grade workflows: replayable/branchable transformation pipelines, missingness matrices, advanced outlier diagnostics, post-hoc tests, richer charts, cross-validation and model diagnostics.
2. Connectors and scale: database connectors, Parquet, larger-than-memory ingestion, background jobs and isolated server-side compute workers.
3. BI and AI agents: grounded natural-language-to-SQL, data quality monitoring, KPI semantic layer and scheduled reports.
4. Production readiness: automated tests, security review, tenant isolation, observability, SLOs, backups, recovery, accessibility and load testing.

Every new capability must have a defined data contract, failure states, security boundary, tests and documentation before it is described as complete.