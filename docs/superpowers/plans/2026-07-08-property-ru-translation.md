# Property RU Translation Fields Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an admin enter a Russian title and Russian select-option values directly on a property configuration (Priority, Type, or any future custom property), so the client displays them in Russian mode without needing a code change per property.

**Architecture:** Two nullable columns (`title_ru`, `select_options_ru`) added to `property_configurations` via a new hand-rolled Kotlin migration step; the same fields flow through the entity, DTOs, and service validation; the admin form (`PropertyForm.tsx`) gains optional RU inputs; display call sites resolve title/option text through new `localizedPropertyTitle`/`localizedPropertyOptionValue` helpers (admin RU field → static dictionary → raw English, in that order).

**Tech Stack:** Kotlin / Spring Boot / Hibernate / Postgres (backend, `service/`), Remix / React / react-i18next (frontend, `client/`).

**Spec:** `docs/superpowers/specs/2026-07-08-property-ru-translation-design.md`

## Global Constraints

- Backend working directory: `D:\22.05.2026 8 00\cherry\service` (Git Bash: `/d/22.05.2026 8 00/cherry/service`). Frontend: `D:\22.05.2026 8 00\cherry\client`.
- **No Docker on this machine.** `./gradlew test` runs `WorkspaceControllerTests`, which uses Testcontainers (spins up a real Postgres container) — this WILL FAIL here with a Docker-connection error. Every backend task's verification step is therefore: (a) `./gradlew compileKotlin compileTestKotlin` to confirm the code (including new/changed tests) compiles, and (b) manual verification against the actually-running local dev stack (portable Postgres + `gradlew bootRun`, started via `start-cherry.bat`) using `curl` and `psql`. The tests you add ARE real and correct — they just can't execute in this environment; they'll run wherever Docker is available (CI, another machine).
- To apply the new migration to the live dev database: stop the running backend, restart it once with `DATABASE_MIGRATION_MODE=MIGRATE` (it applies pending steps then shuts itself down — this is intentional, existing behavior in `DatabaseMigrator.kt`), then restart normally with `DATABASE_MIGRATION_MODE=NONE` (as `start-cherry.bat` already does). Do NOT leave it running in `MIGRATE` mode.
- Git identity for commits: `git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "..."`. Work happens directly on `main` (no feature branch requested this time) unless you judge otherwise — ask if unsure.
- RU fields are optional everywhere: `null`/blank is valid input and valid stored state; nothing may require them.
- `defaultValue` has no separate RU column — its Russian text is always derived from `selectOptionsRu` at the same index as `defaultValue` within `selectOptions`.
- Frontend has no test runner; verification is `npm run typecheck` plus manual browser/curl checks against the running dev client (`http://localhost:5173`) — do not restart the frontend dev server unless a task explicitly says to (Vite hot-reloads component/route changes).
- Do not remove the existing `property.value.*` static dictionary in `client/app/locales/{ru,en}.ts` — it remains a fallback layer.

---

### Task 1: Database migration — add `title_ru` / `select_options_ru` columns and backfill Priority/Type

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/database/SchemaVersion.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/database/DatabaseMigrator.kt`

**Interfaces:**
- Produces: DB columns `property_configurations.title_ru TEXT` (nullable) and `property_configurations.select_options_ru TEXT[]` (nullable); schema version `"0.0.3"`. Task 2 (entity) reads these columns.

- [ ] **Step 1: Add `VERSION_0_0_3` to `SchemaVersion.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.database

enum class SchemaVersion(val value: String) {
    VERSION_ZERO("0.0.0"),
    VERSION_0_0_1("0.0.1"),
    VERSION_0_0_2("0.0.2"),
    VERSION_0_0_3("0.0.3");

    companion object {
        fun fromValue(value: String): SchemaVersion {
            return entries.firstOrNull { it.value == value.lowercase() }
                ?: throw IllegalArgumentException("Unknown field type: $value")
        }

        val currentVersion: SchemaVersion = VERSION_0_0_3
    }
}
```

- [ ] **Step 2: Add the migration branch in `DatabaseMigrator.kt`**

In the `when (schemaVersion)` block, find:

```kotlin
                SchemaVersion.VERSION_0_0_2 -> {
                    jdbcTemplate.execute("""
                        ALTER TABLE test_case_runs
                        ADD COLUMN notes TEXT;
                    """.trimIndent())

                    jdbcTemplate.update("INSERT INTO schema_version (version) VALUES (?);", "0.0.2")
                }
                SchemaVersion.VERSION_0_0_2 -> {
                    break
                }
```

(the second `VERSION_0_0_2` arm — currently the terminal `break` case — replace it entirely with a new `VERSION_0_0_2` migration arm plus a new terminal `VERSION_0_0_3` arm):

```kotlin
                SchemaVersion.VERSION_0_0_2 -> {
                    jdbcTemplate.execute("""
                        ALTER TABLE property_configurations
                        ADD COLUMN title_ru TEXT;
                    """.trimIndent())

                    jdbcTemplate.execute("""
                        ALTER TABLE property_configurations
                        ADD COLUMN select_options_ru TEXT[];
                    """.trimIndent())

                    jdbcTemplate.update(
                        "UPDATE property_configurations SET title_ru = ?, select_options_ru = ? WHERE title = ? AND source = ?;",
                        "Приоритет",
                        arrayOf("Критический", "Высокий", "Средний", "Низкий"),
                        "Priority",
                        PropertyConfigurationSource.SYSTEM.toString()
                    )

                    jdbcTemplate.update(
                        "UPDATE property_configurations SET title_ru = ?, select_options_ru = ? WHERE title = ? AND source = ?;",
                        "Тип",
                        arrayOf("Другое", "Функциональный", "Смоук", "Исследовательский"),
                        "Type",
                        PropertyConfigurationSource.SYSTEM.toString()
                    )

                    jdbcTemplate.update("INSERT INTO schema_version (version) VALUES (?);", "0.0.3")
                }
                SchemaVersion.VERSION_0_0_3 -> {
                    break
                }
```

Note: there were previously two arms both named `SchemaVersion.VERSION_0_0_2` in the `when` (a Kotlin `when` on an enum allows this — only the first-declared arm for a given branch executes per iteration of the surrounding `while` loop, and since `schemaVersion` is reassigned after each iteration from the DB, the loop naturally advances one version at a time). After this edit there is exactly one arm per version again (`VERSION_ZERO`, `VERSION_0_0_1`, `VERSION_0_0_2`, `VERSION_0_0_3`), matching the original file's structure.

`PropertyConfigurationSource` is already imported at the top of this file — no new import needed. The `arrayOf(...)` pattern for a `TEXT[]` column is already proven earlier in this same file (the `VERSION_ZERO` arm's `select_options` inserts) — follow it exactly.

- [ ] **Step 3: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat compileKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 4: Apply the migration to the live dev database**

Stop the running backend (close its terminal window or Ctrl+C), then:

```bash
cd "/d/22.05.2026 8 00/cherry/service"
DATABASE_MIGRATION_MODE=MIGRATE DATABASE_URL=jdbc:postgresql://localhost:5432/cherry DATABASE_USERNAME=cherry_user DATABASE_PASSWORD=cherry_pass ./gradlew.bat bootRun
```

Expected in the log: `Migrating VERSION_0_0_2`, then `Migration to version 0.0.3 complete`, then `*** Application in migration mode, shutting down ***`, then the process exits.

- [ ] **Step 5: Verify the schema and backfilled data directly**

```bash
"C:\Users\user\pgsql-portable\pgsql\bin\psql.exe" -U cherry_user -d cherry -c "SELECT title, title_ru, select_options, select_options_ru FROM property_configurations WHERE source = 'SYSTEM';"
```

Expected: two rows — `Priority | Приоритет | {Critical,High,Medium,Low} | {Критический,Высокий,Средний,Низкий}` and `Type | Тип | {Other,Functional,Smoke,Exploratory} | {Другое,Функциональный,Смоук,Исследовательский}`.

- [ ] **Step 6: Restart the backend normally**

```bash
cd "/d/22.05.2026 8 00/cherry/service"
DATABASE_MIGRATION_MODE=NONE DATABASE_URL=jdbc:postgresql://localhost:5432/cherry DATABASE_USERNAME=cherry_user DATABASE_PASSWORD=cherry_pass ./gradlew.bat bootRun
```

(Run this in the background / a separate terminal, since it's a long-running server — or use `start-cherry.bat` which does the same with `NONE` already set.) Expected: server starts and stays up on `:8080`.

- [ ] **Step 7: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/database/SchemaVersion.kt service/src/main/kotlin/com/cherry/cherryservice/database/DatabaseMigrator.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): add schema migration for property title_ru/select_options_ru"
```

---

### Task 2: Backend model + DTOs — carry `titleRu` / `selectOptionsRu`

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/models/PropertyConfiguration.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/properties/PropertyConfigurationDTO.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/properties/CreatePropertyConfigurationDTO.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/properties/UpdatePropertyConfigurationDTO.kt`

**Interfaces:**
- Consumes: DB columns from Task 1.
- Produces: `PropertyConfiguration` entity with `var titleRu: String?` and `var selectOptionsRu: List<String>?`; `PropertyConfigurationDTO` with the same two fields (serialized to JSON as `titleRu`/`selectOptionsRu`); `CreatePropertyConfigurationDTO`/`UpdatePropertyConfigurationDTO` with the same two fields, both defaulting to `null` (backward compatible with every existing call site). Task 3 (service) reads/writes these.

- [ ] **Step 1: Update `PropertyConfiguration.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.models

import com.cherry.cherryservice.dto.properties.PropertyConfigurationDTO
import com.cherry.cherryservice.dto.properties.PropertyConfigurationSource
import com.cherry.cherryservice.dto.properties.PropertyConfigurationType
import jakarta.persistence.*
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.annotations.UpdateTimestamp
import org.hibernate.type.SqlTypes
import java.util.Date
import java.util.UUID

@Entity(name = "property_configurations")
class PropertyConfiguration(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(name = "external_id", nullable = false)
    val externalID: UUID = UUID.randomUUID(),

    @Column(name = "creation_date")
    @CreationTimestamp
    val creationDate: Date = Date(),

    @Column(name = "modify_date")
    @UpdateTimestamp
    val modifyDate: Date = Date(),

    @Column(name = "source", nullable = false)
    @Enumerated(EnumType.STRING)
    val source: PropertyConfigurationSource,

    @Column(name = "title", nullable = false)
    var title: String,

    @Column(name = "title_ru", nullable = true)
    var titleRu: String?,

    @Column(name = "property_type", nullable = false)
    @Enumerated(EnumType.STRING)
    var propertyType: PropertyConfigurationType,

    @Column(name = "is_required", nullable = false)
    var isRequired: Boolean,

    @Column(name = "default_value", nullable = true)
    var defaultValue: String?,

    @Column(name = "select_options", nullable = true)
    @JdbcTypeCode(SqlTypes.ARRAY)
    var selectOptions: List<String>?,

    @Column(name = "select_options_ru", nullable = true)
    @JdbcTypeCode(SqlTypes.ARRAY)
    var selectOptionsRu: List<String>?,
) {

    fun toDTO(): PropertyConfigurationDTO {
        return PropertyConfigurationDTO(externalID, creationDate, source, title, titleRu, propertyType, isRequired, defaultValue, selectOptions, selectOptionsRu)
    }
}
```

- [ ] **Step 2: Update `PropertyConfigurationDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.properties

import com.fasterxml.jackson.annotation.JsonProperty
import java.util.Date
import java.util.UUID

data class PropertyConfigurationDTO(
    val propertyConfigurationID: UUID,
    val creationDate: Date,
    val source: PropertyConfigurationSource,
    val title: String,
    val titleRu: String?,
    val propertyType: PropertyConfigurationType,
    @JsonProperty("isRequired")
    val isRequired: Boolean,
    val defaultValue: String?,
    val selectOptions: List<String>?,
    val selectOptionsRu: List<String>?
)
```

- [ ] **Step 3: Update `CreatePropertyConfigurationDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.properties

import com.fasterxml.jackson.annotation.JsonProperty

data class CreatePropertyConfigurationDTO(
    val title: String,
    val titleRu: String? = null,
    val propertyType: PropertyConfigurationType,
    @JsonProperty("isRequired")
    val isRequired: Boolean,
    val defaultValue: String?,
    val selectOptions: List<String>?,
    val selectOptionsRu: List<String>? = null
)
```

- [ ] **Step 4: Update `UpdatePropertyConfigurationDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.properties

import com.fasterxml.jackson.annotation.JsonProperty
import java.util.UUID

data class UpdatePropertyConfigurationDTO(
    val propertyConfigurationID: UUID,
    val title: String,
    val titleRu: String? = null,
    @JsonProperty("isRequired")
    val isRequired: Boolean,
    val defaultValue: String?,
    val selectOptions: List<String>?,
    val selectOptionsRu: List<String>? = null
)
```

Note: `titleRu`/`selectOptionsRu` default to `null` so every existing named-argument call site (in `WorkspaceService.kt` and the existing tests in `WorkspaceControllerTests.kt`) keeps compiling unchanged — Task 3 is the only place that needs to actually pass these fields through.

- [ ] **Step 5: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat compileKotlin compileTestKotlin`
Expected: `BUILD SUCCESSFUL`. (This will fail here if Task 3's `WorkspaceService.kt` still constructs `PropertyConfiguration(...)` without the two new required-but-defaultless entity params — the entity class itself has no defaults, only the DTOs do. If it fails with "no value passed for parameter titleRu/selectOptionsRu", that's expected until Task 3; note it and proceed only if Task 3 is done in the same sitting, otherwise stop here — this task's own scope is DTOs/entity only, so a failing compile at this exact point signals Task 3 must follow immediately, not that this task did something wrong.)

- [ ] **Step 6: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/models/PropertyConfiguration.kt service/src/main/kotlin/com/cherry/cherryservice/dto/properties/PropertyConfigurationDTO.kt service/src/main/kotlin/com/cherry/cherryservice/dto/properties/CreatePropertyConfigurationDTO.kt service/src/main/kotlin/com/cherry/cherryservice/dto/properties/UpdatePropertyConfigurationDTO.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): add titleRu/selectOptionsRu to property model and DTOs"
```

(If Step 5's compile failed as noted above, commit anyway — Task 3 fixes the compile in the same build. Do not skip committing to "wait for green"; these two tasks are meant to land together in history as separate, reviewable commits.)

---

### Task 3: Backend service — pass through RU fields, validate length, add tests

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/services/WorkspaceService.kt:166-233` (`updateProperty`, `createProperty`)
- Modify: `service/src/test/kotlin/com/cherry/cherryservice/controllers/WorkspaceControllerTests.kt`

**Interfaces:**
- Consumes: `PropertyConfiguration(...)` entity constructor and `CreatePropertyConfigurationDTO`/`UpdatePropertyConfigurationDTO` from Task 2.
- Produces: `createProperty`/`updateProperty` reject (400, via the existing `require(...)` → `IllegalArgumentException` → `Tools.mapErrorToResponse` path) when `selectOptionsRu != null && selectOptionsRu.size != selectOptions?.size`.

- [ ] **Step 1: Update `updateProperty` in `WorkspaceService.kt`**

Find:

```kotlin
            PropertyConfigurationSource.CUSTOMER -> {
                if (property.isRequired) {
                    require(!property.defaultValue.isNullOrBlank()) { "Required properties must have a default value" }
                }

                if (model.propertyType == PropertyConfigurationType.SINGLE_SELECT_LIST) {
                    requireNotNull(property.selectOptions) { "Missing select options configuration" }

                    if (property.defaultValue != null) {
                        require(property.selectOptions.contains(property.defaultValue)) { "Default value must be a valid option" }
                    }
                }

                // intentionally don't allow direct changing of the property type in order to reduce complexity
                // to change the type, the property should be deleted and recreated with the correct type
                model.title = property.title
                model.isRequired = property.isRequired
                model.defaultValue = property.defaultValue
                model.selectOptions = property.selectOptions
            }
```

Replace with:

```kotlin
            PropertyConfigurationSource.CUSTOMER -> {
                if (property.isRequired) {
                    require(!property.defaultValue.isNullOrBlank()) { "Required properties must have a default value" }
                }

                if (model.propertyType == PropertyConfigurationType.SINGLE_SELECT_LIST) {
                    requireNotNull(property.selectOptions) { "Missing select options configuration" }

                    if (property.defaultValue != null) {
                        require(property.selectOptions.contains(property.defaultValue)) { "Default value must be a valid option" }
                    }
                }

                if (property.selectOptionsRu != null) {
                    require(property.selectOptionsRu.size == property.selectOptions?.size) { "selectOptionsRu must have the same number of entries as selectOptions" }
                }

                // intentionally don't allow direct changing of the property type in order to reduce complexity
                // to change the type, the property should be deleted and recreated with the correct type
                model.title = property.title
                model.titleRu = property.titleRu
                model.isRequired = property.isRequired
                model.defaultValue = property.defaultValue
                model.selectOptions = property.selectOptions
                model.selectOptionsRu = property.selectOptionsRu
            }
```

- [ ] **Step 2: Update `createProperty` in `WorkspaceService.kt`**

Find:

```kotlin
    @Transactional
    fun createProperty(property: CreatePropertyConfigurationDTO) {
        if (property.propertyType == PropertyConfigurationType.SINGLE_SELECT_LIST) {
            requireNotNull(property.selectOptions) { "Missing select options configuration" }
        }

        if (property.isRequired) {
            requireNotNull(property.defaultValue) { "Missing default value" }
        }

        val newModel = PropertyConfiguration(
            source = PropertyConfigurationSource.CUSTOMER,
            title = property.title,
            propertyType = property.propertyType,
            isRequired = property.isRequired,
            defaultValue = property.defaultValue,
            selectOptions = property.selectOptions
        )
```

Replace with:

```kotlin
    @Transactional
    fun createProperty(property: CreatePropertyConfigurationDTO) {
        if (property.propertyType == PropertyConfigurationType.SINGLE_SELECT_LIST) {
            requireNotNull(property.selectOptions) { "Missing select options configuration" }
        }

        if (property.isRequired) {
            requireNotNull(property.defaultValue) { "Missing default value" }
        }

        if (property.selectOptionsRu != null) {
            require(property.selectOptionsRu.size == property.selectOptions?.size) { "selectOptionsRu must have the same number of entries as selectOptions" }
        }

        val newModel = PropertyConfiguration(
            source = PropertyConfigurationSource.CUSTOMER,
            title = property.title,
            titleRu = property.titleRu,
            propertyType = property.propertyType,
            isRequired = property.isRequired,
            defaultValue = property.defaultValue,
            selectOptions = property.selectOptions,
            selectOptionsRu = property.selectOptionsRu
        )
```

- [ ] **Step 3: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat compileKotlin compileTestKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 4: Add tests to `WorkspaceControllerTests.kt`**

Add these four `@Test` functions anywhere alongside the existing property tests (e.g. directly after `should fail to create select list property without options`, around line 333):

```kotlin
    @Test
    fun `should create select list property with matching selectOptionsRu`() {
        val property = CreatePropertyConfigurationDTO(
            title = "Severity",
            titleRu = "Серьёзность",
            propertyType = PropertyConfigurationType.SINGLE_SELECT_LIST,
            isRequired = true,
            defaultValue = "Blocker",
            selectOptions = listOf("Blocker", "Major", "Minor"),
            selectOptionsRu = listOf("Блокирующий", "Значительный", "Незначительный")
        )

        mockMvc.perform(post("/api/v1/workspace/properties")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(property)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.status").value("SUCCESS"))

        val resultProperty = getProperties().first { it.title == property.title }
        assertEquals(property.titleRu, resultProperty.titleRu)
        assertEquals(property.selectOptionsRu, resultProperty.selectOptionsRu)
    }

    @Test
    fun `should allow blank entries in selectOptionsRu`() {
        val property = CreatePropertyConfigurationDTO(
            title = "Environment",
            titleRu = "Окружение",
            propertyType = PropertyConfigurationType.SINGLE_SELECT_LIST,
            isRequired = true,
            defaultValue = "Staging",
            selectOptions = listOf("Staging", "Production"),
            selectOptionsRu = listOf("", "Продакшн")
        )

        mockMvc.perform(post("/api/v1/workspace/properties")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(property)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.status").value("SUCCESS"))

        val resultProperty = getProperties().first { it.title == property.title }
        assertEquals(listOf("", "Продакшн"), resultProperty.selectOptionsRu)
    }

    @Test
    fun `should fail to create property when selectOptionsRu length does not match selectOptions`() {
        val property = CreatePropertyConfigurationDTO(
            title = "Mismatched",
            propertyType = PropertyConfigurationType.SINGLE_SELECT_LIST,
            isRequired = true,
            defaultValue = "A",
            selectOptions = listOf("A", "B", "C"),
            selectOptionsRu = listOf("А", "Б")
        )

        mockMvc.perform(post("/api/v1/workspace/properties")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(property)))
            .andExpect(status().isBadRequest)
    }

    @Test
    fun `should have Russian translations backfilled for system properties`() {
        val properties = getProperties()

        val priority = properties.first { it.title == "Priority" }
        assertEquals("Приоритет", priority.titleRu)
        assertEquals(listOf("Критический", "Высокий", "Средний", "Низкий"), priority.selectOptionsRu)

        val type = properties.first { it.title == "Type" }
        assertEquals("Тип", type.titleRu)
        assertEquals(listOf("Другое", "Функциональный", "Смоук", "Исследовательский"), type.selectOptionsRu)
    }
```

- [ ] **Step 5: Compile the test sources**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat compileTestKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 6: Attempt to run the tests (expected to fail in this environment — this is not a regression)**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat test --tests "*WorkspaceControllerTests*"`
Expected: fails with a Testcontainers/Docker-connection error (no Docker daemon on this machine — see Global Constraints). This is expected and does not block this task. Do not attempt to install Docker or work around this as part of this plan.

- [ ] **Step 7: Manual verification against the live dev backend**

With the backend running (`NONE` mode, from Task 1 Step 6):

```bash
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"title":"Severity","titleRu":"Серьёзность","propertyType":"SINGLE_SELECT_LIST","isRequired":true,"defaultValue":"Blocker","selectOptions":["Blocker","Major","Minor"],"selectOptionsRu":["Блокирующий","Значительный","Незначительный"]}' \
  http://localhost:8080/api/v1/workspace/properties
```

Expected: `{"status":"SUCCESS"}`. Then:

```bash
curl -s http://localhost:8080/api/v1/workspace/properties
```

Expected: the response includes the new "Severity" property with `"titleRu":"Серьёзность"` and `"selectOptionsRu":["Блокирующий","Значительный","Незначительный"]`, and the existing "Priority"/"Type" entries show their backfilled `titleRu`/`selectOptionsRu` from Task 1. Then confirm the mismatched-length rejection:

```bash
curl -s -w '\n%{http_code}\n' -X POST -H 'Content-Type: application/json' \
  -d '{"title":"Mismatched","propertyType":"SINGLE_SELECT_LIST","isRequired":true,"defaultValue":"A","selectOptions":["A","B","C"],"selectOptionsRu":["А","Б"]}' \
  http://localhost:8080/api/v1/workspace/properties
```

Expected: last line `400`.

Clean up the test "Severity" property created above so it doesn't pollute the shared dev database (find its `propertyConfigurationID` from the `properties` GET response, then):

```bash
curl -s -X DELETE http://localhost:8080/api/v1/workspace/properties/<propertyConfigurationID>
```

- [ ] **Step 8: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/services/WorkspaceService.kt service/src/test/kotlin/com/cherry/cherryservice/controllers/WorkspaceControllerTests.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): validate and persist property titleRu/selectOptionsRu"
```

---

### Task 4: Frontend — model type + display-resolution helpers

**Files:**
- Modify: `client/app/models/types.ts:37-46` (`PropertyConfiguration` interface)
- Modify: `client/app/utility/propertyText.ts`

**Interfaces:**
- Produces:
  - `PropertyConfiguration` gains `titleRu?: string`, `selectOptionsRu?: string[]`.
  - `localizedPropertyTitle(t: TFunction, language: string, property: { title: string; titleRu?: string | null }): string`
  - `localizedPropertyOptionValue(t: TFunction, language: string, property: { selectOptions?: string[] | null; selectOptionsRu?: string[] | null }, rawValue: string): string`
  - These replace `translatePropertyText(t: TFunction, text: string): string`, which is deleted. Task 5 rewires every call site to the two new functions.

- [ ] **Step 1: Update `PropertyConfiguration` in `client/app/models/types.ts`**

Find:

```ts
export interface PropertyConfiguration {
	propertyConfigurationID: string
	creationDate: number
	source: PropertyConfigurationSource
	title: string
	propertyType: PropertyType
	isRequired: boolean
	defaultValue?: string
	selectOptions?: string[]
}
```

Replace with:

```ts
export interface PropertyConfiguration {
	propertyConfigurationID: string
	creationDate: number
	source: PropertyConfigurationSource
	title: string
	titleRu?: string
	propertyType: PropertyType
	isRequired: boolean
	defaultValue?: string
	selectOptions?: string[]
	selectOptionsRu?: string[]
}
```

- [ ] **Step 2: Replace `client/app/utility/propertyText.ts`**

Replace the full file content:

```ts
import type { TFunction } from 'i18next'

export function localizedPropertyTitle(
	t: TFunction,
	language: string,
	property: { title: string; titleRu?: string | null }
): string {
	if (language === 'ru' && property.titleRu) {
		return property.titleRu
	}
	return t(`property.value.${property.title}`, {
		defaultValue: property.title,
	})
}

export function localizedPropertyOptionValue(
	t: TFunction,
	language: string,
	property: {
		selectOptions?: string[] | null
		selectOptionsRu?: string[] | null
	},
	rawValue: string
): string {
	if (language === 'ru') {
		const index = property.selectOptions?.indexOf(rawValue) ?? -1
		const ru = index >= 0 ? property.selectOptionsRu?.[index] : undefined
		if (ru) {
			return ru
		}
	}
	return t(`property.value.${rawValue}`, { defaultValue: rawValue })
}
```

- [ ] **Step 3: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: FAILS with errors in every file that still imports `translatePropertyText` (PropertyInput.tsx, TestCaseForm.tsx, TestCaseSelector.tsx, configuration.properties._index.tsx, configuration.properties.$propertyID._index.tsx, test-cases.$projectShortCode._index.tsx, test-cases.$projectShortCode.$testCaseNumber._index.tsx). This is expected — Task 5 fixes every call site. Note the failing file list and proceed.

- [ ] **Step 4: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add client/app/models/types.ts client/app/utility/propertyText.ts
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): add titleRu/selectOptionsRu to PropertyConfiguration, rewrite propertyText helpers"
```

(Commit despite the expected typecheck failure — Task 5 is the matching fix, landing as its own reviewable commit, same rationale as backend Task 2/3.)

---

### Task 5: Frontend — rewire all seven display call sites to the new helpers

**Files:**
- Modify: `client/app/components/PropertyInput.tsx`
- Modify: `client/app/components/TestCaseForm.tsx`
- Modify: `client/app/components/TestCaseSelector.tsx`
- Modify: `client/app/routes/configuration.properties._index.tsx`
- Modify: `client/app/routes/configuration.properties.$propertyID._index.tsx`
- Modify: `client/app/routes/test-cases.$projectShortCode._index.tsx`
- Modify: `client/app/routes/test-cases.$projectShortCode.$testCaseNumber._index.tsx`

**Interfaces:**
- Consumes: `localizedPropertyTitle`, `localizedPropertyOptionValue` from Task 4's `client/app/utility/propertyText.ts`.

- [ ] **Step 1: `PropertyInput.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'
```

Find:

```tsx
	const { t } = useTranslation()
	const notSetValue = t('property.notSet')
```

Replace with:

```tsx
	const { t, i18n } = useTranslation()
	const notSetValue = t('property.notSet')
```

Find:

```tsx
	const placeholder = `${actionWord} ${translatePropertyText(
		t,
		property.title
	)}${!property.isRequired ? ` (${t('property.optional')})` : ''}`
```

Replace with:

```tsx
	const placeholder = `${actionWord} ${localizedPropertyTitle(
		t,
		i18n.language,
		property
	)}${!property.isRequired ? ` (${t('property.optional')})` : ''}`
```

Find:

```tsx
				<SelectDropdown
					options={options}
					value={internalValue}
					onChange={handleChange}
					placeholder={placeholder}
					optionLabel={(option) => translatePropertyText(t, option)}
				/>
```

Replace with:

```tsx
				<SelectDropdown
					options={options}
					value={internalValue}
					onChange={handleChange}
					placeholder={placeholder}
					optionLabel={(option) =>
						localizedPropertyOptionValue(t, i18n.language, property, option)
					}
				/>
```

- [ ] **Step 2: `TestCaseForm.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyTitle } from '~/utility/propertyText'
```

Find:

```tsx
	const { t } = useTranslation()
```

(this appears once, near the top of the component function — confirm it's the only occurrence before replacing) Replace with:

```tsx
	const { t, i18n } = useTranslation()
```

Find:

```tsx
							<div className="text-sm font-medium text-gray-900">
								{translatePropertyText(t, property.title)}
							</div>
```

Replace with:

```tsx
							<div className="text-sm font-medium text-gray-900">
								{localizedPropertyTitle(t, i18n.language, property)}
							</div>
```

- [ ] **Step 3: `TestCaseSelector.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'
```

Find:

```tsx
	const { t } = useTranslation()
```

Replace with:

```tsx
	const { t, i18n } = useTranslation()
```

Find:

```tsx
									<span className="ml-2 text-sm text-gray-700">
										{translatePropertyText(t, option)}
									</span>
```

Replace with:

```tsx
									<span className="ml-2 text-sm text-gray-700">
										{localizedPropertyOptionValue(t, i18n.language, property, option)}
									</span>
```

(`property` is the function parameter of the enclosing `renderFilterInput(property, propertyID, filterValue)` — already in scope at this point.)

Find:

```tsx
								<label className="block text-sm font-medium text-gray-700">
									{translatePropertyText(t, property.title)}
								</label>
```

Replace with:

```tsx
								<label className="block text-sm font-medium text-gray-700">
									{localizedPropertyTitle(t, i18n.language, property)}
								</label>
```

Find:

```tsx
				<SelectDropdown
					value={t('testCase.selector.filter')}
					options={availableProperties.map((prop) => prop.title)}
					optionLabel={(title) => translatePropertyText(t, title)}
					onChange={(title) => {
```

Replace with:

```tsx
				<SelectDropdown
					value={t('testCase.selector.filter')}
					options={availableProperties.map((prop) => prop.title)}
					optionLabel={(title) => {
						const prop = availableProperties.find((p) => p.title === title)
						return prop
							? localizedPropertyTitle(t, i18n.language, prop)
							: title
					}}
					onChange={(title) => {
```

- [ ] **Step 4: `configuration.properties._index.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'
```

Find:

```tsx
	const { t } = useTranslation()
```

Replace with:

```tsx
	const { t, i18n } = useTranslation()
```

Find:

```tsx
			header: t('common.title'),
			key: 'title',
			render: (property) => translatePropertyText(t, property.title),
		},
```

Replace with:

```tsx
			header: t('common.title'),
			key: 'title',
			render: (property) => localizedPropertyTitle(t, i18n.language, property),
		},
```

Find:

```tsx
			render: (property) => (
				<span className="text-gray-500">
					{property.defaultValue
						? translatePropertyText(t, property.defaultValue)
						: '-'}
				</span>
			),
```

Replace with:

```tsx
			render: (property) => (
				<span className="text-gray-500">
					{property.defaultValue
						? localizedPropertyOptionValue(
								t,
								i18n.language,
								property,
								property.defaultValue
						  )
						: '-'}
				</span>
			),
```

- [ ] **Step 5: `configuration.properties.$propertyID._index.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'
```

Find (the component's destructure — confirm `i18n` isn't already there):

```tsx
	const { t } = useTranslation()
	const { property } =
		useOutletContext<PropertyConfigurationDetailsOutletContext>()
```

Replace with:

```tsx
	const { t, i18n } = useTranslation()
	const { property } =
		useOutletContext<PropertyConfigurationDetailsOutletContext>()
```

Find:

```tsx
				<h2 className="text-2xl font-semibold text-gray-900 mb-6">
					{translatePropertyText(t, property.title)}
				</h2>
```

Replace with:

```tsx
				<h2 className="text-2xl font-semibold text-gray-900 mb-6">
					{localizedPropertyTitle(t, i18n.language, property)}
				</h2>
```

Find:

```tsx
						<dd className="mt-1 text-sm text-gray-900">
							{property.defaultValue
								? translatePropertyText(t, property.defaultValue)
								: '-'}
						</dd>
```

Replace with:

```tsx
						<dd className="mt-1 text-sm text-gray-900">
							{property.defaultValue
								? localizedPropertyOptionValue(
										t,
										i18n.language,
										property,
										property.defaultValue
								  )
								: '-'}
						</dd>
```

Find:

```tsx
							<dd className="mt-1 text-sm text-gray-900">
								{property.selectOptions
									.map((option) => translatePropertyText(t, option))
									.join(', ')}
							</dd>
```

Replace with:

```tsx
							<dd className="mt-1 text-sm text-gray-900">
								{property.selectOptions
									.map((option) =>
										localizedPropertyOptionValue(t, i18n.language, property, option)
									)
									.join(', ')}
							</dd>
```

- [ ] **Step 6: `test-cases.$projectShortCode._index.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue } from '~/utility/propertyText'
```

Find:

```tsx
export default function TestCasesIndex() {
	const { t } = useTranslation()
```

Replace with:

```tsx
export default function TestCasesIndex() {
	const { t, i18n } = useTranslation()
```

Find:

```tsx
			render: (testCase) => {
				const value = priorityConfig
					? testCase.propertyValues[priorityConfig.propertyConfigurationID]
					: undefined
				return value ? translatePropertyText(t, value) : '-'
			},
```

Replace with:

```tsx
			render: (testCase) => {
				const value = priorityConfig
					? testCase.propertyValues[priorityConfig.propertyConfigurationID]
					: undefined
				return value && priorityConfig
					? localizedPropertyOptionValue(t, i18n.language, priorityConfig, value)
					: '-'
			},
```

Find:

```tsx
			render: (testCase) => {
				const value = typeConfig
					? testCase.propertyValues[typeConfig.propertyConfigurationID]
					: undefined
				return value ? translatePropertyText(t, value) : '-'
			},
```

Replace with:

```tsx
			render: (testCase) => {
				const value = typeConfig
					? testCase.propertyValues[typeConfig.propertyConfigurationID]
					: undefined
				return value && typeConfig
					? localizedPropertyOptionValue(t, i18n.language, typeConfig, value)
					: '-'
			},
```

- [ ] **Step 7: `test-cases.$projectShortCode.$testCaseNumber._index.tsx`**

Find:

```tsx
import { translatePropertyText } from '~/utility/propertyText'
```

Replace with:

```tsx
import { localizedPropertyOptionValue, localizedPropertyTitle } from '~/utility/propertyText'
```

Find:

```tsx
export default function TestCaseDetails() {
	const { t } = useTranslation()
```

Replace with:

```tsx
export default function TestCaseDetails() {
	const { t, i18n } = useTranslation()
```

Find:

```tsx
								<div className="text-sm font-medium text-gray-900">
									{translatePropertyText(
										t,
										propertyValue.propertyConfiguration.title
									)}
								</div>
								<div className="mt-2 text-sm text-gray-700">
									{propertyValue.value
										? translatePropertyText(t, propertyValue.value)
										: t('property.notSet')}
								</div>
```

Replace with:

```tsx
								<div className="text-sm font-medium text-gray-900">
									{localizedPropertyTitle(
										t,
										i18n.language,
										propertyValue.propertyConfiguration
									)}
								</div>
								<div className="mt-2 text-sm text-gray-700">
									{propertyValue.value
										? localizedPropertyOptionValue(
												t,
												i18n.language,
												propertyValue.propertyConfiguration,
												propertyValue.value
										  )
										: t('property.notSet')}
								</div>
```

- [ ] **Step 8: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS (0 errors) — this resolves the expected failure from Task 4 Step 3.

- [ ] **Step 9: Browser verification**

With the frontend dev server already running (do not restart it), open `http://localhost:5173` and, in Russian mode:
- A test case's Priority/Type still show translated values (unchanged behavior from before this task, now sourced through the new helper).
- `/configuration/properties` list and a property detail page still show Приоритет/Тип correctly.

- [ ] **Step 10: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add client/app/components/PropertyInput.tsx client/app/components/TestCaseForm.tsx client/app/components/TestCaseSelector.tsx client/app/routes/configuration.properties._index.tsx "client/app/routes/configuration.properties.\$propertyID._index.tsx" "client/app/routes/test-cases.\$projectShortCode._index.tsx" "client/app/routes/test-cases.\$projectShortCode.\$testCaseNumber._index.tsx"
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): rewire property display sites to localizedProperty* helpers"
```

---

### Task 6: Frontend — admin form RU inputs

**Files:**
- Modify: `client/app/components/PropertyForm.tsx`

**Interfaces:**
- Produces: `PropertyFormData` gains `titleRu?: string` and `selectOptionsRu?: string[]` (index-aligned with `selectOptions`, blank entries become `''` not omitted). `configuration.properties.new.tsx` and `configuration.properties.$propertyID.edit._index.tsx` need no changes — they already forward the full form payload as JSON.

- [ ] **Step 1: Add `titleRu`/`selectOptionsRu` to `PropertyFormData` and the internal option state**

Find:

```tsx
export interface PropertyFormData extends Record<string, any> {
	title: string
	propertyType: PropertyType
	isRequired: boolean
	defaultValue?: string
	selectOptions?: string[]
}
```

Replace with:

```tsx
export interface PropertyFormData extends Record<string, any> {
	title: string
	titleRu?: string
	propertyType: PropertyType
	isRequired: boolean
	defaultValue?: string
	selectOptions?: string[]
	selectOptionsRu?: string[]
}
```

Find:

```tsx
// Change interface name
interface SelectOption {
	id: string
	value: string
}
```

Replace with:

```tsx
// Change interface name
interface SelectOption {
	id: string
	value: string
	valueRu: string
}
```

Find:

```tsx
const createInitialSelectState = (
	selectOptions?: string[],
	defaultValue?: string
): { options: SelectOption[]; defaultId?: string } => {
	if (!selectOptions?.length) {
		return {
			options: [{ id: uuid(), value: '' }],
			defaultId: undefined,
		}
	}

	const options = selectOptions.map((value) => ({
		id: uuid(),
		value,
	}))

	const defaultId = defaultValue
		? options.find((opt) => opt.value === defaultValue)?.id
		: undefined

	return { options, defaultId }
}
```

Replace with:

```tsx
const createInitialSelectState = (
	selectOptions?: string[],
	selectOptionsRu?: string[],
	defaultValue?: string
): { options: SelectOption[]; defaultId?: string } => {
	if (!selectOptions?.length) {
		return {
			options: [{ id: uuid(), value: '', valueRu: '' }],
			defaultId: undefined,
		}
	}

	const options = selectOptions.map((value, index) => ({
		id: uuid(),
		value,
		valueRu: selectOptionsRu?.[index] ?? '',
	}))

	const defaultId = defaultValue
		? options.find((opt) => opt.value === defaultValue)?.id
		: undefined

	return { options, defaultId }
}
```

Find:

```tsx
	const [
		{ options: selectOptions, defaultId: selectedDefaultValueId },
		setSelectState,
	] = useState(() =>
		createInitialSelectState(
			defaultValues?.selectOptions,
			defaultValues?.defaultValue
		)
	)
```

Replace with:

```tsx
	const [
		{ options: selectOptions, defaultId: selectedDefaultValueId },
		setSelectState,
	] = useState(() =>
		createInitialSelectState(
			defaultValues?.selectOptions,
			defaultValues?.selectOptionsRu,
			defaultValues?.defaultValue
		)
	)
```

Find:

```tsx
	const addOption = () => {
		setSelectOptions([...selectOptions, { id: uuid(), value: '' }])
	}

	const updateOption = (id: string, value: string) => {
		setSelectOptions(
			selectOptions.map((opt) => (opt.id === id ? { ...opt, value } : opt))
		)
	}
```

Replace with:

```tsx
	const addOption = () => {
		setSelectOptions([...selectOptions, { id: uuid(), value: '', valueRu: '' }])
	}

	const updateOption = (id: string, value: string) => {
		setSelectOptions(
			selectOptions.map((opt) => (opt.id === id ? { ...opt, value } : opt))
		)
	}

	const updateOptionRu = (id: string, valueRu: string) => {
		setSelectOptions(
			selectOptions.map((opt) => (opt.id === id ? { ...opt, valueRu } : opt))
		)
	}
```

- [ ] **Step 2: Include the new fields in the submit payload**

Find:

```tsx
	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const form = event.currentTarget

		const formData = new FormData(form)
		const data: PropertyFormData = {
			title: formData.get('title') as string,
			propertyType: selectedType,
			isRequired: formData.get('isRequired') === 'true',
			defaultValue: getDefaultValueForType(),
			selectOptions:
				selectedType === PropertyType.singleSelectList
					? selectOptions
							.filter((opt) => opt.value.trim() !== '')
							.map((opt) => opt.value)
					: undefined,
		}

		onSubmit(data)
	}
```

Replace with:

```tsx
	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		const form = event.currentTarget

		const formData = new FormData(form)
		const validOptions =
			selectedType === PropertyType.singleSelectList
				? selectOptions.filter((opt) => opt.value.trim() !== '')
				: []

		const data: PropertyFormData = {
			title: formData.get('title') as string,
			titleRu: (formData.get('titleRu') as string) || undefined,
			propertyType: selectedType,
			isRequired: formData.get('isRequired') === 'true',
			defaultValue: getDefaultValueForType(),
			selectOptions:
				selectedType === PropertyType.singleSelectList
					? validOptions.map((opt) => opt.value)
					: undefined,
			selectOptionsRu:
				selectedType === PropertyType.singleSelectList
					? validOptions.map((opt) => opt.valueRu)
					: undefined,
		}

		onSubmit(data)
	}
```

(Every element of `selectOptionsRu` is always present — blank string, not omitted — so its length always matches `selectOptions`, satisfying the backend's length check from Task 3 by construction.)

- [ ] **Step 3: Add the "Название (RU)" input next to Title**

Find:

```tsx
			<div>
				<label
					htmlFor="title"
					className="block text-sm font-medium text-gray-700"
				>
					{t('common.title')}
				</label>
				<input
					type="text"
					name="title"
					id="title"
					required
					defaultValue={defaultValues?.title}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
				/>
			</div>
```

Replace with:

```tsx
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label
						htmlFor="title"
						className="block text-sm font-medium text-gray-700"
					>
						{t('common.title')}
					</label>
					<input
						type="text"
						name="title"
						id="title"
						required
						defaultValue={defaultValues?.title}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					/>
				</div>
				<div>
					<label
						htmlFor="titleRu"
						className="block text-sm font-medium text-gray-700"
					>
						{t('property.titleRuLabel')}
					</label>
					<input
						type="text"
						name="titleRu"
						id="titleRu"
						defaultValue={defaultValues?.titleRu}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					/>
				</div>
			</div>
```

- [ ] **Step 4: Add a RU input per select option row**

Find:

```tsx
											<div className="flex-grow">
												<input
													type="text"
													value={option.value}
													onChange={(e) =>
														updateOption(
															option.id,
															e.target.value
														)
													}
													required
													placeholder={t('property.optionPlaceholder', {
														number: index + 1,
													})}
													className="w-full border-0 px-4 py-2 focus:ring-0 focus:outline-none bg-transparent"
												/>
											</div>
```

Replace with:

```tsx
											<div className="flex-grow">
												<input
													type="text"
													value={option.value}
													onChange={(e) =>
														updateOption(
															option.id,
															e.target.value
														)
													}
													required
													placeholder={t('property.optionPlaceholder', {
														number: index + 1,
													})}
													className="w-full border-0 px-4 py-2 focus:ring-0 focus:outline-none bg-transparent"
												/>
											</div>
											<div className="flex-grow border-l border-gray-200">
												<input
													type="text"
													value={option.valueRu}
													onChange={(e) =>
														updateOptionRu(
															option.id,
															e.target.value
														)
													}
													placeholder={t('property.optionRuPlaceholder')}
													className="w-full border-0 px-4 py-2 focus:ring-0 focus:outline-none bg-transparent"
												/>
											</div>
```

- [ ] **Step 5: Add the two new translation keys**

In `client/app/locales/ru.ts`, inside the `property` object, add (next to `optionPlaceholder`):

```ts
		optionPlaceholder: 'Вариант {{number}}',
		titleRuLabel: 'Название (RU)',
		optionRuPlaceholder: 'Вариант на русском (необязательно)',
```

In `client/app/locales/en.ts`, inside the `property` object, add (next to `optionPlaceholder`):

```ts
		optionPlaceholder: 'Option {{number}}',
		titleRuLabel: 'Russian Title',
		optionRuPlaceholder: 'Russian value (optional)',
```

- [ ] **Step 6: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS.

- [ ] **Step 7: Browser verification**

With the frontend dev server running: go to `/configuration/properties/new`, fill Title="Severity", Название (RU)="Серьёзность", type=Single-select list, add options Blocker/Major/Minor with RU values Блокирующий/Значительный/(leave third blank), save. Then view the created property's detail page in Russian mode — title shows "Серьёзность", first two options show Russian, third shows "Minor" (English fallback, since its RU field was left blank). Delete this test property afterward via its detail page's Delete button (keeps the shared dev DB clean).

- [ ] **Step 8: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add client/app/components/PropertyForm.tsx client/app/locales/ru.ts client/app/locales/en.ts
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): add optional RU title/option inputs to property admin form"
```

---

### Task 7: Final sweep — full bilingual verification

**Files:** none (verification only; fixes go in whichever file the check reveals a problem in).

- [ ] **Step 1: Full typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS.

- [ ] **Step 2: Backend compile (full, including tests)**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && ./gradlew.bat compileKotlin compileTestKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 3: Re-verify existing Priority/Type behavior end to end**

With both servers running, in the browser at `http://localhost:5173`:
- RU mode: create a new test case, confirm Priority/Type dropdowns show "Приоритет"/"Тип" as labels and "Критический"/"Другое" etc. as options (sourced now via `titleRu`/`selectOptionsRu` from the DB, not the static dictionary — should look identical to before this feature).
- EN mode: same test case creation flow shows all-English, unaffected.
- Test case list and detail pages: Priority/Type values still show correctly translated in RU, unchanged in EN.
- `/configuration/properties`: list and detail pages for Priority and Type show Russian in RU mode.

- [ ] **Step 4: Verify a property with only a partially-filled RU form still degrades gracefully**

Using the "Severity" property from Task 6 Step 7 (recreate it if already deleted): confirm the untranslated third option ("Minor") shows in English in RU mode without any raw i18n key (like `property.value.Minor`) leaking into the UI, then delete it.

- [ ] **Step 5: Confirm no regression in the static-dictionary fallback**

In RU mode, on a page rendering the Priority property, temporarily verify (via `psql`, do not persist this) that if `title_ru`/`select_options_ru` were `NULL` the static dictionary would still cover "Priority"/"Critical" etc. — this was already true before this feature and this task only needs a read-only sanity check:

```bash
"C:\Users\user\pgsql-portable\pgsql\bin\psql.exe" -U cherry_user -d cherry -c "SELECT title, title_ru FROM property_configurations;"
```

Confirm output includes the expected rows; no data changes needed here.

- [ ] **Step 6: Commit (if any fixes were needed in prior steps; otherwise skip)**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add -A
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "fix(client,service): address property RU translation sweep findings"
```
