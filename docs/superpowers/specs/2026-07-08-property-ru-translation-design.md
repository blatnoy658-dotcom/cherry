# Property RU/EN translation via backend fields (2026-07-08)

## Goal

Property configurations (Priority, Type, and any future custom property) currently show their title and select-list option values (e.g. "Critical", "High", "Other") in English regardless of the active UI language, because these are admin-authored free text stored in Postgres — not a fixed enum. The client-side static dictionary added earlier (`property.value.*` in `ru.ts`/`en.ts`) covers only the two properties that exist today and requires a manual code change for every new property or option.

This spec adds first-class Russian fields to the property configuration data model, so an admin creating or editing a property can enter its Russian name and option values directly — no code change needed for new properties going forward.

## Decisions (confirmed with user)

- RU fields are **optional**. Blank RU input is valid; display falls back to the existing static dictionary, then to the raw English text. Nothing breaks for properties without RU data.
- The two existing SYSTEM properties (Priority, Type) get their RU values **backfilled via a database migration step**, since SYSTEM properties cannot be edited through the admin form (`WorkspaceService.updateProperty` silently no-ops for `PropertyConfigurationSource.SYSTEM`).
- `defaultValue` does not get its own RU field. Since a property's `defaultValue` is always equal to one of its `selectOptions` entries, its Russian text is derived by finding its index in `selectOptions` and reading the same index in the new `selectOptionsRu` array. This keeps default-value translation always in sync with the option list — no separate field that could drift.
- The client's static `property.value.*` dictionary (built earlier this session) is **kept**, not removed — it becomes a second-tier fallback for properties/options that match well-known words but have no admin-entered RU value.

## Architecture

### Database (Postgres, via the hand-rolled Kotlin migrator)

Cherry has no Flyway/Liquibase — schema changes are versioned Kotlin code in `service/src/main/kotlin/com/cherry/cherryservice/database/DatabaseMigrator.kt`, gated by `SchemaVersion` (currently `VERSION_0_0_2`) and applied only when `DATABASE_MIGRATION_MODE=MIGRATE`.

Add `SchemaVersion.VERSION_0_0_3`, with a migration branch that:
1. `ALTER TABLE property_configurations ADD COLUMN title_ru TEXT;`
2. `ALTER TABLE property_configurations ADD COLUMN select_options_ru TEXT[];`
3. Backfills the two existing SYSTEM rows:
   - Priority: `title_ru = 'Приоритет'`, `select_options_ru = ARRAY['Критический','Высокий','Средний','Низкий']` (same order as the existing `select_options = ARRAY['Critical','High','Medium','Low']`).
   - Type: `title_ru = 'Тип'`, `select_options_ru = ARRAY['Другое','Функциональный','Смоук','Исследовательский']` (matching `ARRAY['Other','Functional','Smoke','Exploratory']`).
4. Inserts schema version `'0.0.3'` into `schema_version`.

Both new columns are nullable; existing CUSTOMER properties created before this migration simply have `NULL` in both, which the app treats identically to "admin left RU blank."

### Backend (Kotlin / Spring Boot)

**`PropertyConfiguration` entity** (`service/src/main/kotlin/com/cherry/cherryservice/models/PropertyConfiguration.kt`): add
```kotlin
@Column(name = "title_ru", nullable = true)
var titleRu: String?,

@Column(name = "select_options_ru", nullable = true)
@JdbcTypeCode(SqlTypes.ARRAY)
var selectOptionsRu: List<String>?,
```
`toDTO()` passes both through.

**DTOs** (`PropertyConfigurationDTO`, `CreatePropertyConfigurationDTO`, `UpdatePropertyConfigurationDTO`): each gains `titleRu: String?` and `selectOptionsRu: List<String>?`.

**`WorkspaceService.createProperty` / `updateProperty`**:
- Pass `titleRu`/`selectOptionsRu` straight through to the model, same as every other field.
- Validation: if `selectOptionsRu` is non-null, its size must equal `selectOptions`'s size (`require(property.selectOptionsRu == null || property.selectOptionsRu.size == property.selectOptions?.size)`) — index-aligned, so a mismatch is a data-integrity bug worth rejecting at the API boundary, not a UI nuisance to work around. Individual elements may be blank strings (admin skipped translating that one option); blank means "no override," not "wrong length."
- SYSTEM property update behavior is unchanged (still rejected) — the two SYSTEM rows are seeded by migration, not the API, so this doesn't block anything.

### Frontend — admin authoring form (`PropertyForm.tsx`)

- A new optional text input **"Название (RU)"** next to the existing Title field.
- For `SINGLE_SELECT_LIST` properties, each option row (`property.optionPlaceholder` input) gets a second, optional input for its Russian text, positioned inline with the English one.
- `PropertyFormData` (the shape passed to `onSubmit`) gains `titleRu?: string` and `selectOptionsRu?: string[]` (same filter/index alignment as `selectOptions` — an empty RU input becomes an empty string at that index, not an omitted array slot, preserving index alignment for the backend check).
- Both `configuration.properties.new.tsx` and `configuration.properties.$propertyID.edit._index.tsx` already forward the full `PropertyFormData`/update payload as JSON to the API unchanged — no route-level code needs new field-specific handling, the new fields ride along automatically.

### Frontend — display resolution (`client/app/utility/propertyText.ts`)

Replace the single `translatePropertyText(t, text)` helper with two functions that take the owning `property` object so they can reach its RU fields, plus the active language (since `titleRu`/`selectOptionsRu` are raw Russian text, not passed through i18next — they must only be used when the UI is actually in Russian):

```ts
export function localizedPropertyTitle(
  t: TFunction,
  language: string,
  property: { title: string; titleRu?: string | null }
): string {
  if (language === 'ru' && property.titleRu) return property.titleRu
  return t(`property.value.${property.title}`, { defaultValue: property.title })
}

export function localizedPropertyOptionValue(
  t: TFunction,
  language: string,
  property: { selectOptions?: string[] | null; selectOptionsRu?: string[] | null },
  rawValue: string
): string {
  if (language === 'ru') {
    const index = property.selectOptions?.indexOf(rawValue) ?? -1
    const ru = index >= 0 ? property.selectOptionsRu?.[index] : undefined
    if (ru) return ru
  }
  return t(`property.value.${rawValue}`, { defaultValue: rawValue })
}
```

Resolution order for both: (1) admin-entered RU field, if the UI is in Russian and the field is non-blank, (2) static `property.value.*` dictionary entry, (3) raw English text unchanged. In English mode, step 1 is skipped entirely and the raw title/value passes through as before (identical to current EN behavior).

These replace the current `translatePropertyText(t, text)` calls in all seven sites touched during the earlier i18n pass:
- `PropertyInput.tsx` (placeholder text, `SelectDropdown` `optionLabel`)
- `TestCaseForm.tsx` (property label)
- `TestCaseSelector.tsx` (filter checkbox option labels, property filter label, "add filter" dropdown property names)
- `configuration.properties._index.tsx` (title column, default-value column)
- `configuration.properties.$propertyID._index.tsx` (heading, default-value field, select-options join)
- `test-cases.$projectShortCode._index.tsx` (Priority/Type column cell values)
- `test-cases.$projectShortCode.$testCaseNumber._index.tsx` (property label, property value)

Each call site already has the `property` (or `propertyValue.propertyConfiguration`) object in scope, so no new prop drilling is needed — only the function name/arguments change.

**Model type** (`client/app/models/types.ts`, `PropertyConfiguration` interface): add `titleRu?: string`, `selectOptionsRu?: string[]`.

## Error handling

- Backend rejects a create/update where `selectOptionsRu` length doesn't match `selectOptions` length — surfaces as today's existing generic 400 error path (`Tools.mapErrorToResponse`), no new client-side error UI needed.
- Missing/blank RU fields are not errors at any layer — they are the expected default state and resolve via fallback.
- Migration step follows the existing pattern exactly (raw SQL via `jdbcTemplate`, wrapped in the existing while-loop and version-bump), so it inherits the existing migration safety behavior (dev/test-gated `REBUILD`, explicit opt-in `MIGRATE`, forced shutdown after migrating in non-test environments).

## Testing / verification

1. Run the migration against the running local Postgres (`DATABASE_MIGRATION_MODE=MIGRATE`, per `docs`/memory on this project's local setup) and confirm `schema_version` advances to `0.0.3` and Priority/Type rows have `title_ru`/`select_options_ru` populated.
2. Backend: `curl` `GET /api/v1/workspace/properties` and confirm the new fields appear with the seeded Russian values for Priority/Type.
3. Backend: create a CUSTOMER property via `POST` with `selectOptionsRu` of mismatched length → expect a 400. With matching length (including one blank element) → expect success, `GET` reflects it.
4. Frontend: `npm run typecheck` passes.
5. Frontend, in the browser: create a new select-list property, fill only some RU option fields, save. View it in RU mode — filled options show Russian, blank ones show English (or the static dictionary word if it happens to match, e.g. "Critical"). Switch to EN — always shows English regardless of RU fields.
6. Frontend: Priority/Type property values (existing behavior from the earlier static-dictionary pass) still render correctly in both languages everywhere previously verified (test case form/detail/list, property config list/detail, filters) — this spec changes the resolution *source*, not the *behavior*, so no regression is expected.
