# Test Case Pre/Post-conditions and Expected/Actual Result (2026-07-08)

## Goal

Cherry's test case currently has only Title, Description, Properties (Priority/Type), and Test Instructions. Classic test-case management needs four more fields: Pre-conditions, Post-conditions, Expected Result, and Actual Result. This spec adds them.

## Decisions (confirmed with user)

- All four fields live on the **Test Case** definition (create/edit form), in this order relative to existing fields: **Title → Description → Pre-conditions → Post-conditions → Expected Result → Actual Result → Properties → Test Instructions**.
- All four are optional multi-line text fields (`textarea`), same style/behavior as the existing Description field — no validation, nullable.
- These four also appear on the **Test Case detail page**, same order, with a "not specified" fallback per field (matching the existing `noDescription`/`noTestInstructions` pattern).
- On the **Test Case Run execution page** (where a tester records Pass/Fail/Skip while running a test case within a test run):
  - Pre-conditions, Post-conditions, and Expected Result are shown **read-only**, sourced from the live Test Case (see Architecture — this matches how Description/Test Instructions already behave on this exact page).
  - Actual Result is shown as an **editable textarea**, seeded from the Test Case's Actual Result value at test-run-creation time, then independently editable per run (alongside the existing Notes field, saved via the same action).
- **Explicitly out of scope for this iteration:** the DOCX export (Test Plan / Test Results generation) will NOT include any of these four fields. The Test Case Selector's property filters are unaffected — these are free-text fields, not filterable properties, consistent with Description/Test Instructions already not being filterable.

## Architecture

### A discovered precedent that shapes this design

While investigating where to add Pre-conditions/Post-conditions/Expected Result on the Test Case Run execution page, two different existing behaviors were found for the same "does TestCaseRun snapshot or live-read from TestCase" question:

- The **frontend execution page** (`test-runs.$projectShortCode.$testRunNumber.$testCaseNumber.tsx`) reads Description and Test Instructions from `testCaseRun.testCase.description` / `testCaseRun.testCase.testInstructions` — i.e., the **live**, current Test Case data nested in the API response — not from `testCaseRun.description`/`testCaseRun.testInstructions` (the backend's own snapshot columns on `test_case_runs`, populated once at run-creation time).
- The **DOCX export** backend code (`WorkspaceService.exportTestRunAsDocx`, `PLAN` export type) instead reads `testCaseRun.description` — the frozen snapshot column — for its "Description" section.

So the snapshot columns exist and are populated, but only the export path consumes them; the on-screen execution page already ignores them in favor of live data. Since DOCX export is out of scope here, this spec follows the **frontend's actual precedent** (live read) for the three read-only fields, and does **not** add new snapshot columns to `test_case_runs` for them — avoiding schema bloat for columns nothing would read. Only **Actual Result** gets a new `test_case_runs` column, because unlike the other three it must be independently editable per test-run instance (it cannot be shared with the master Test Case, the same way `notes` already isn't).

### Backend (Kotlin / Spring Boot / Postgres)

**Migration** (`SchemaVersion.VERSION_0_0_4`, `DatabaseMigrator.kt`):
```sql
ALTER TABLE test_cases ADD COLUMN preconditions TEXT;
ALTER TABLE test_cases ADD COLUMN postconditions TEXT;
ALTER TABLE test_cases ADD COLUMN expected_result TEXT;
ALTER TABLE test_cases ADD COLUMN actual_result TEXT;
ALTER TABLE test_case_runs ADD COLUMN actual_result TEXT;
```
All five columns nullable — no backfill needed (existing rows simply have `NULL`, which the UI already treats as "not specified" for Description/Test Instructions today).

**`TestCase.kt` entity**: add `var preconditions: String?`, `var postconditions: String?`, `var expectedResult: String?`, `var actualResult: String?`, following the exact pattern of the existing `description`/`testInstructions` columns. `toDTO()` passes all four through.

**`TestCaseDTO.kt`**: add the same four fields.

**`CreateTestCaseDTO.kt`**: add the same four fields (optional/nullable) — this single DTO is already reused for both create and update (`WorkspaceService.createTestCase`/`updateTestCase` both take it), so no separate update DTO changes are needed.

**`TestCaseRun.kt` entity**: add `var actualResult: String?` only (not the other three, per the Architecture section above).

**`TestCaseRunDTO.kt`**: add `actualResult: String?`.

**`UpdateTestCaseRunDTO.kt`**: add `actualResult: String?` alongside the existing `notes: String?`.

**`WorkspaceService.kt`**:
- `createTestCase`/`updateTestCase`: pass the four new `CreateTestCaseDTO` fields through to the `TestCase` entity, same treatment as `description`/`testInstructions`.
- The Test Case Run creation loop (where a new `TestRun` is created and one `TestCaseRun` is seeded per included test case): add `actualResult = testCaseModel.actualResult` alongside the existing `title`/`description`/`testInstructions` copies.
- `updateTestCaseRun`: also set `testCaseRun.actualResult = updateDTO.actualResult`, alongside the existing `status`/`notes` assignment.

### Frontend (Remix / React / react-i18next)

**`client/app/models/types.ts`**: add the four fields to `TestCase` and `CreateTestCase`; add `actualResult?: string` to `TestCaseRun`.

**`TestCaseForm.tsx`** (used for both create and edit): insert four new `textarea` sections between the existing Description section and the existing Properties section, in the decided order (Pre-conditions → Post-conditions → Expected Result → Actual Result). Each follows the exact markup/styling pattern of the existing Description field: a `<label>`, a `<textarea>` with a `name` attribute, no `required`, and a placeholder. `handleSubmit`'s `CreateTestCase` payload object gains the four corresponding `formData.get(...)` reads.

**`test-cases.$projectShortCode.$testCaseNumber._index.tsx`** (detail page): add four new sections in the same order, each following the existing Test Instructions section's exact display pattern (`<h3>` label + value-or-fallback-text, `whitespace-pre-wrap` for multi-line content).

**`test-runs.$projectShortCode.$testRunNumber.$testCaseNumber.tsx`** (execution page):
- Add three new read-only sections (Pre-conditions, Post-conditions, Expected Result) using the exact same pattern as the existing Description/Test Instructions sections on this page — i.e., reading from `testCaseRun.testCase.preconditions` / `testCaseRun.testCase.postconditions` / `testCaseRun.testCase.expectedResult` (live data, per the Architecture decision above), each with a "not specified" fallback.
- Add one new **editable** Actual Result `<textarea name="actualResult">` inside the existing `<form id="testCaseForm">`, positioned alongside the existing Notes textarea, defaulting to `testCaseRun.actualResult`.
- `UpdateTestCaseRun` interface and `handleSave`'s payload construction gain `actualResult`, read from the same form via `FormData`, exactly mirroring how `notes` is currently read and submitted.

**Locale keys** (`client/app/locales/ru.ts` / `en.ts`, inside the existing `testCase` namespace — reused as-is on the test-run execution page too, the same way `testCase.testInstructions` is already reused there): `preconditions`, `postconditions`, `expectedResult`, `actualResult` (field labels), `noPreconditions`/`noPostconditions`/`noExpectedResult`/`noActualResult` (detail-page fallback text, matching `noDescription`/`noTestInstructions`), and `preconditionsPlaceholder`/`postconditionsPlaceholder`/`expectedResultPlaceholder`/`actualResultPlaceholder` (form input placeholders, matching `descriptionPlaceholder`/`testInstructionsPlaceholder`). Russian and English values for all of these follow the same phrasing conventions established in the existing `testCase.*` keys.

## Error handling

- All five new columns are nullable at every layer (DB, entity, DTO, TypeScript interface) — no new validation rules, no new failure modes. Existing test cases/runs created before this feature simply have `null`/`undefined` for all new fields, which every new UI section already treats as "not specified," matching how pre-existing Description/Test Instructions gaps are handled today.
- No new error paths in `WorkspaceService` — the four Test Case fields and the one Test Case Run field are passed through exactly like their existing siblings (`description`, `testInstructions`, `notes`), inheriting whatever error handling already wraps those (none beyond the standard `Tools.mapErrorToResponse` catch-all).

## Testing / verification

1. Backend: `./gradlew.bat compileKotlin compileTestKotlin` passes. No Docker on this machine, so the existing Testcontainers-based `WorkspaceControllerTests` cannot execute here (established constraint from the prior property-translation feature) — verification is compile plus live curl/psql against the running dev stack, plus (if the plan calls for it) new integration test additions that compile but run wherever Docker is available.
2. Backend, live: create a test case via `POST /api/v1/workspace/test-cases/{code}` with all four new fields populated, confirm they round-trip via `GET`. Create a test run including that test case, confirm the resulting `TestCaseRunDTO` has `actualResult` seeded from the test case's value. `PUT` the test-case-run with a different `actualResult`, confirm it updates independently of the original test case's value.
3. Frontend: `npm run typecheck` passes.
4. Frontend, browser, both languages: create/edit a test case exercising all four new fields in the specified order; view its detail page and confirm all four display correctly (and show fallback text when left blank); create a test run for it, open its execution page, confirm Pre-conditions/Post-conditions/Expected Result show read-only (matching the test case's current values) and Actual Result is editable and saves correctly alongside Notes.
5. Confirm a pre-existing test case (created before this feature, all new fields `null`) still renders correctly everywhere touched — no crashes, correct fallback text.
