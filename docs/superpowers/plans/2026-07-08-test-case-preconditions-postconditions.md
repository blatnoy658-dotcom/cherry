# Test Case Pre/Post-conditions and Expected/Actual Result Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add four optional text fields to Cherry's Test Case — Pre-conditions, Post-conditions, Expected Result, Actual Result — visible on the create/edit form and detail page, with Actual Result additionally snapshotted onto each Test Case Run and independently editable there (like the existing Notes field).

**Architecture:** Five new nullable Postgres columns (4 on `test_cases`, 1 on `test_case_runs`) flow through the Kotlin entities/DTOs/service layer to the Remix client's test-case form, detail page, and test-run execution page. Pre-conditions/Post-conditions/Expected Result on the execution page are read **live** from the nested Test Case (matching how Description/Test Instructions already behave there), not from a frozen snapshot — only Actual Result gets its own `test_case_runs` column because it must be independently editable per run.

**Tech Stack:** Kotlin / Spring Boot / Hibernate / Postgres (backend, `service/`), Remix / React / react-i18next (frontend, `client/`).

**Spec:** `docs/superpowers/specs/2026-07-08-test-case-preconditions-postconditions-design.md`

## Global Constraints

- Backend working directory: `D:\22.05.2026 8 00\cherry\service` (Git Bash: `/d/22.05.2026 8 00/cherry/service`). Frontend: `D:\22.05.2026 8 00\cherry\client`. `JAVA_HOME` must be set for gradle: `JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"`.
- **No Docker on this machine.** `./gradlew.bat test` (Testcontainers) WILL FAIL here — this is expected, not a regression. Backend verification is `./gradlew.bat compileKotlin compileTestKotlin` plus manual `curl`/`psql` against the actually-running local dev stack (portable Postgres + `gradlew bootRun`, started via `start-cherry.bat`).
- To apply a new migration to the live dev database: stop the running backend, restart once with `DATABASE_MIGRATION_MODE=MIGRATE` (applies pending steps, then shuts itself down — existing behavior), then restart normally with `DATABASE_MIGRATION_MODE=NONE`.
- psql: `C:\Users\user\pgsql-portable\pgsql\bin\psql.exe -U cherry_user -d cherry`.
- Git identity: `git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "..."`.
- All five new columns are nullable everywhere (DB, entity, DTO, TypeScript) — no new validation, no required fields.
- Frontend has no test runner; verification is `npm run typecheck` plus manual browser/curl checks against the running dev client (`http://localhost:5173`) — do not restart the frontend dev server (Vite hot-reloads).
- Field order everywhere a form/detail page lists them: **Pre-conditions → Post-conditions → Expected Result → Actual Result** (this exact order, confirmed with the user).
- Pre-conditions/Post-conditions/Expected Result on the Test Case Run execution page are read from `testCaseRun.testCase.X` (the nested, live Test Case data) — do NOT add `preconditions`/`postconditions`/`expected_result` columns to `test_case_runs`. Only `actual_result` gets a new column there.

---

### Task 1: Database migration — add preconditions/postconditions/expected_result/actual_result columns

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/database/SchemaVersion.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/database/DatabaseMigrator.kt`

**Interfaces:**
- Produces: DB columns `test_cases.preconditions`, `test_cases.postconditions`, `test_cases.expected_result`, `test_cases.actual_result` (all nullable TEXT), and `test_case_runs.actual_result` (nullable TEXT). Schema version `"0.0.4"`. Task 2 (entities) reads these columns.

- [ ] **Step 1: Add `VERSION_0_0_4` to `SchemaVersion.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.database

enum class SchemaVersion(val value: String) {
    VERSION_ZERO("0.0.0"),
    VERSION_0_0_1("0.0.1"),
    VERSION_0_0_2("0.0.2"),
    VERSION_0_0_3("0.0.3"),
    VERSION_0_0_4("0.0.4");

    companion object {
        fun fromValue(value: String): SchemaVersion {
            return entries.firstOrNull { it.value == value.lowercase() }
                ?: throw IllegalArgumentException("Unknown field type: $value")
        }

        val currentVersion: SchemaVersion = VERSION_0_0_4
    }
}
```

- [ ] **Step 2: Add the migration branch in `DatabaseMigrator.kt`**

Find the terminal arm:

```kotlin
                SchemaVersion.VERSION_0_0_3 -> {
                    break
                }
```

Replace it with a real migration arm plus a new terminal arm:

```kotlin
                SchemaVersion.VERSION_0_0_3 -> {
                    jdbcTemplate.execute("""
                        ALTER TABLE test_cases
                        ADD COLUMN preconditions TEXT;
                    """.trimIndent())

                    jdbcTemplate.execute("""
                        ALTER TABLE test_cases
                        ADD COLUMN postconditions TEXT;
                    """.trimIndent())

                    jdbcTemplate.execute("""
                        ALTER TABLE test_cases
                        ADD COLUMN expected_result TEXT;
                    """.trimIndent())

                    jdbcTemplate.execute("""
                        ALTER TABLE test_cases
                        ADD COLUMN actual_result TEXT;
                    """.trimIndent())

                    jdbcTemplate.execute("""
                        ALTER TABLE test_case_runs
                        ADD COLUMN actual_result TEXT;
                    """.trimIndent())

                    jdbcTemplate.update("INSERT INTO schema_version (version) VALUES (?);", "0.0.4")
                }
                SchemaVersion.VERSION_0_0_4 -> {
                    break
                }
```

- [ ] **Step 3: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat compileKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 4: Apply the migration to the live dev database**

Stop the running backend, then:

```bash
cd "/d/22.05.2026 8 00/cherry/service"
JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" DATABASE_MIGRATION_MODE=MIGRATE DATABASE_URL=jdbc:postgresql://localhost:5432/cherry DATABASE_USERNAME=cherry_user DATABASE_PASSWORD=cherry_pass ./gradlew.bat bootRun
```

Expected in the log: `Migrating VERSION_0_0_3`, then `Migration to version 0.0.4 complete`, then the process shuts itself down.

- [ ] **Step 5: Verify the schema directly**

```bash
"C:\Users\user\pgsql-portable\pgsql\bin\psql.exe" -U cherry_user -d cherry -c "\d test_cases"
"C:\Users\user\pgsql-portable\pgsql\bin\psql.exe" -U cherry_user -d cherry -c "\d test_case_runs"
```

Expected: `test_cases` lists `preconditions`, `postconditions`, `expected_result`, `actual_result` (all `text`); `test_case_runs` lists `actual_result` (`text`).

- [ ] **Step 6: Restart the backend normally**

```bash
cd "/d/22.05.2026 8 00/cherry/service"
JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" DATABASE_MIGRATION_MODE=NONE DATABASE_URL=jdbc:postgresql://localhost:5432/cherry DATABASE_USERNAME=cherry_user DATABASE_PASSWORD=cherry_pass ./gradlew.bat bootRun
```

Run this in the background (long-running server) or use `start-cherry.bat`. Expected: server stays up on `:8080`.

- [ ] **Step 7: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/database/SchemaVersion.kt service/src/main/kotlin/com/cherry/cherryservice/database/DatabaseMigrator.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): add schema migration for test case pre/post-conditions and results"
```

---

### Task 2: Backend model + DTOs — carry the four Test Case fields and Test Case Run's Actual Result

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/models/TestCase.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/testcases/TestCaseDTO.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/testcases/CreateTestCaseDTO.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/models/TestCaseRun.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/testruns/TestCaseRunDTO.kt`
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/dto/testruns/UpdateTestCaseRunDTO.kt`

**Interfaces:**
- Consumes: DB columns from Task 1.
- Produces: `TestCase` entity with `var preconditions: String?`, `var postconditions: String?`, `var expectedResult: String?`, `var actualResult: String?`; `TestCaseDTO` with the same four fields; `CreateTestCaseDTO` with the same four fields, all defaulting to `null`; `TestCaseRun` entity with `var actualResult: String?`; `TestCaseRunDTO` with `actualResult: String?`; `UpdateTestCaseRunDTO` with `actualResult: String? = null`. Task 3 (service) reads/writes these.

- [ ] **Step 1: Update `TestCase.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.models

import com.cherry.cherryservice.dto.projects.WorkspaceProjectDTO
import com.cherry.cherryservice.dto.testcases.TestCaseDTO
import jakarta.persistence.*
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UpdateTimestamp
import java.util.*

@Entity(name = "test_cases")
class TestCase(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(name = "external_id")
    val externalID: UUID = UUID.randomUUID(),

    @Column(name = "creation_date")
    @CreationTimestamp
    val creationDate: Date = Date(),

    @Column(name = "modify_date")
    @UpdateTimestamp
    val modifyDate: Date = Date(),

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id")
    val project: WorkspaceProject,

    @Column(name = "test_case_number")
    val testCaseNumber: Long,

    @Column(name = "title")
    var title: String,

    @Column(name = "description")
    var description: String?,

    @Column(name = "test_instructions")
    var testInstructions: String?,

    @Column(name = "preconditions")
    var preconditions: String?,

    @Column(name = "postconditions")
    var postconditions: String?,

    @Column(name = "expected_result")
    var expectedResult: String?,

    @Column(name = "actual_result")
    var actualResult: String?,

    @OneToMany(mappedBy = "testCase")
    val propertyValues: List<TestCasePropertyValue> = emptyList(),
) {

    fun toDTO(): TestCaseDTO {
        val propertyValueMap = emptyMap<UUID, String>().toMutableMap()
        for (propertyValue in propertyValues) {
            propertyValueMap[propertyValue.propertyConfiguration.externalID] = propertyValue.value
        }

        return TestCaseDTO(externalID, creationDate, project.externalID, testCaseNumber, title, description, testInstructions, preconditions, postconditions, expectedResult, actualResult, propertyValueMap)
    }
}
```

- [ ] **Step 2: Update `TestCaseDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.testcases

import java.util.Date
import java.util.UUID

data class TestCaseDTO(
    val testCaseID: UUID,
    val creationDate: Date,
    val projectID: UUID,
    val testCaseNumber: Long,
    val title: String,
    val description: String?,
    val testInstructions: String?,
    val preconditions: String?,
    val postconditions: String?,
    val expectedResult: String?,
    val actualResult: String?,
    val propertyValues: Map<UUID, String>
)
```

- [ ] **Step 3: Update `CreateTestCaseDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.testcases

import java.util.UUID

data class CreateTestCaseDTO(
    val title: String,
    val description: String?,
    val testInstructions: String?,
    val preconditions: String? = null,
    val postconditions: String? = null,
    val expectedResult: String? = null,
    val actualResult: String? = null,
    val propertyValues: Map<UUID, String>
)
```

Note: the four new fields default to `null` so every existing named-argument call site (in `WorkspaceService.kt` and `WorkspaceControllerTests.kt`'s `createTestCase` helper) keeps compiling unchanged.

- [ ] **Step 4: Update `TestCaseRun.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.models

import com.cherry.cherryservice.dto.testruns.TestCaseRunDTO
import com.cherry.cherryservice.dto.testruns.TestCaseRunStatus
import jakarta.persistence.*
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UpdateTimestamp
import java.util.*

@Entity(name = "test_case_runs")
class TestCaseRun(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(name = "external_id")
    val externalID: UUID = UUID.randomUUID(),

    @Column(name = "creation_date")
    @CreationTimestamp
    val creationDate: Date = Date(),

    @Column(name = "modify_date")
    @UpdateTimestamp
    val modifyDate: Date = Date(),

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "test_run_id")
    val testRun: TestRun,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "test_case_id")
    val testCase: TestCase,

    @Column(name = "status")
    @Enumerated(EnumType.STRING)
    var status: TestCaseRunStatus,

    @Column(name = "title")
    var title: String,

    @Column(name = "description")
    var description: String?,

    @Column(name = "test_instructions")
    var testInstructions: String?,

    @Column(name = "notes")
    var notes: String?,

    @Column(name = "actual_result")
    var actualResult: String?,
) {
    fun toDTO(): TestCaseRunDTO {
        return TestCaseRunDTO(externalID, creationDate, testCase.toDTO(), status, title, description, testInstructions, notes, actualResult)
    }
}
```

- [ ] **Step 5: Update `TestCaseRunDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.testruns

import com.cherry.cherryservice.dto.testcases.TestCaseDTO
import com.cherry.cherryservice.models.TestCaseRun
import java.util.Date
import java.util.UUID

data class TestCaseRunDTO(
    val testCaseRunID: UUID,
    val creationDate: Date,
    val testCase: TestCaseDTO,
    val status: TestCaseRunStatus,
    val title: String,
    val description: String?,
    val testInstructions: String?,
    val notes: String?,
    val actualResult: String?
)
```

- [ ] **Step 6: Update `UpdateTestCaseRunDTO.kt`**

Replace the full file content:

```kotlin
package com.cherry.cherryservice.dto.testruns

data class UpdateTestCaseRunDTO(
    val status: TestCaseRunStatus,
    val notes: String?,
    val actualResult: String? = null,
)
```

- [ ] **Step 7: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat compileKotlin compileTestKotlin`
Expected: FAILS — `WorkspaceService.kt`'s `TestCase(...)` and `TestCaseRun(...)` constructor calls are missing the new required (no-default) entity constructor params (entities have no defaults, only the DTOs do). This is expected; Task 3 fixes it. Confirm the failure is specifically about missing `preconditions`/`postconditions`/`expectedResult`/`actualResult` args on `TestCase(...)` and missing `actualResult` on `TestCaseRun(...)` in `WorkspaceService.kt` — if it's about anything else, treat that as a real problem.

- [ ] **Step 8: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/models/TestCase.kt service/src/main/kotlin/com/cherry/cherryservice/dto/testcases/TestCaseDTO.kt service/src/main/kotlin/com/cherry/cherryservice/dto/testcases/CreateTestCaseDTO.kt service/src/main/kotlin/com/cherry/cherryservice/models/TestCaseRun.kt service/src/main/kotlin/com/cherry/cherryservice/dto/testruns/TestCaseRunDTO.kt service/src/main/kotlin/com/cherry/cherryservice/dto/testruns/UpdateTestCaseRunDTO.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): add pre/post-conditions and result fields to TestCase/TestCaseRun models and DTOs"
```

(Commit despite the expected compile failure — Task 3 fixes it in the same build, landing as its own reviewable commit.)

---

### Task 3: Backend service — wire the new fields through, add integration tests

**Files:**
- Modify: `service/src/main/kotlin/com/cherry/cherryservice/services/WorkspaceService.kt` (`createTestCase`, `updateTestCase`, the Test Case Run creation loop inside `createTestRun`, `updateTestCaseRun`)
- Modify: `service/src/test/kotlin/com/cherry/cherryservice/controllers/WorkspaceControllerTests.kt`

**Interfaces:**
- Consumes: `TestCase(...)`/`TestCaseRun(...)` entity constructors and `CreateTestCaseDTO`/`UpdateTestCaseRunDTO` from Task 2.
- Produces: `createTestCase`/`updateTestCase` persist all four new fields (via `Tools.sanitize`, same as `description`/`testInstructions`); new `TestCaseRun`s seed `actualResult` from their source `TestCase`; `updateTestCaseRun` independently overwrites a run's `actualResult`.

- [ ] **Step 1: Update `updateTestCase` in `WorkspaceService.kt`**

Find:

```kotlin
        testCase.title = updateDTO.title
        testCase.description = Tools.sanitize(updateDTO.description)
        testCase.testInstructions = Tools.sanitize(updateDTO.testInstructions)
        testCaseRepository.save(testCase)
```

Replace with:

```kotlin
        testCase.title = updateDTO.title
        testCase.description = Tools.sanitize(updateDTO.description)
        testCase.testInstructions = Tools.sanitize(updateDTO.testInstructions)
        testCase.preconditions = Tools.sanitize(updateDTO.preconditions)
        testCase.postconditions = Tools.sanitize(updateDTO.postconditions)
        testCase.expectedResult = Tools.sanitize(updateDTO.expectedResult)
        testCase.actualResult = Tools.sanitize(updateDTO.actualResult)
        testCaseRepository.save(testCase)
```

- [ ] **Step 2: Update `createTestCase` in `WorkspaceService.kt`**

Find:

```kotlin
        val newTestCaseModel = TestCase(
            project = project,
            testCaseNumber = largestTestCaseNumber + 1,
            title = testCase.title,
            description = Tools.sanitize(testCase.description),
            testInstructions = Tools.sanitize(testCase.testInstructions),
        )
```

Replace with:

```kotlin
        val newTestCaseModel = TestCase(
            project = project,
            testCaseNumber = largestTestCaseNumber + 1,
            title = testCase.title,
            description = Tools.sanitize(testCase.description),
            testInstructions = Tools.sanitize(testCase.testInstructions),
            preconditions = Tools.sanitize(testCase.preconditions),
            postconditions = Tools.sanitize(testCase.postconditions),
            expectedResult = Tools.sanitize(testCase.expectedResult),
            actualResult = Tools.sanitize(testCase.actualResult),
        )
```

- [ ] **Step 3: Update the Test Case Run creation loop in `WorkspaceService.kt`**

Find:

```kotlin
            val newTestCaseRun = TestCaseRun(
                testRun = newTestRun,
                testCase = testCaseModel,
                status = TestCaseRunStatus.PENDING,
                title = testCaseModel.title,
                description = testCaseModel.description,
                testInstructions = testCaseModel.testInstructions,
                notes = null
            )
```

Replace with:

```kotlin
            val newTestCaseRun = TestCaseRun(
                testRun = newTestRun,
                testCase = testCaseModel,
                status = TestCaseRunStatus.PENDING,
                title = testCaseModel.title,
                description = testCaseModel.description,
                testInstructions = testCaseModel.testInstructions,
                notes = null,
                actualResult = testCaseModel.actualResult
            )
```

- [ ] **Step 4: Update `updateTestCaseRun` in `WorkspaceService.kt`**

Find:

```kotlin
        testCaseRun.status = updateDTO.status
        testCaseRun.notes = updateDTO.notes
        testCaseRunRepository.save(testCaseRun)
```

Replace with:

```kotlin
        testCaseRun.status = updateDTO.status
        testCaseRun.notes = updateDTO.notes
        testCaseRun.actualResult = updateDTO.actualResult
        testCaseRunRepository.save(testCaseRun)
```

- [ ] **Step 5: Compile**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat compileKotlin compileTestKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 6: Add two integration tests to `WorkspaceControllerTests.kt`**

Add these two `@Test` functions anywhere alongside the existing test-case tests (e.g. directly after `should create test case with new required property successfully`):

```kotlin
    @Test
    fun `should create test case with preconditions postconditions and results`() {
        val project = createProject()
        val properties = getProperties()
        val propertyValues = mutableMapOf<UUID, String>()
        for (property in properties) {
            if (property.isRequired) {
                propertyValues[property.propertyConfigurationID] = property.defaultValue!!
            }
        }

        val testCase = CreateTestCaseDTO(
            title = "Login Test",
            description = "Verify login flow",
            testInstructions = "1. Open login page\n2. Enter credentials",
            preconditions = "User account must exist",
            postconditions = "User is redirected to dashboard",
            expectedResult = "Login succeeds and dashboard is shown",
            actualResult = "Not yet executed",
            propertyValues = propertyValues
        )

        mockMvc.perform(post("/api/v1/workspace/test-cases/${project.projectShortCode}")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(testCase)))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.status").value("SUCCESS"))

        val resultTestCase = getTestCases(project.projectShortCode).first { it.title == testCase.title }
        assertEquals(testCase.preconditions, resultTestCase.preconditions)
        assertEquals(testCase.postconditions, resultTestCase.postconditions)
        assertEquals(testCase.expectedResult, resultTestCase.expectedResult)
        assertEquals(testCase.actualResult, resultTestCase.actualResult)
    }

    @Test
    fun `should seed test case run actual result from test case and allow independent update`() {
        val project = createProject()
        val properties = getProperties()
        val propertyValues = mutableMapOf<UUID, String>()
        for (property in properties) {
            if (property.isRequired) {
                propertyValues[property.propertyConfigurationID] = property.defaultValue!!
            }
        }

        val testCase = CreateTestCaseDTO(
            title = "Checkout Test",
            description = "Verify checkout flow",
            testInstructions = "1. Add item to cart\n2. Checkout",
            actualResult = "Template starting point",
            propertyValues = propertyValues
        )

        mockMvc.perform(post("/api/v1/workspace/test-cases/${project.projectShortCode}")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(testCase)))
            .andExpect(status().isOk)

        val createdTestCase = getTestCases(project.projectShortCode).first { it.title == testCase.title }

        val createTestRunDTO = CreateTestRunDTO(
            title = "Checkout Run",
            description = "Run description",
            testCaseIDs = listOf(createdTestCase.testCaseID)
        )

        mockMvc.perform(post("/api/v1/workspace/test-runs/${project.projectShortCode}")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(createTestRunDTO)))
            .andExpect(status().isOk)

        val testRuns = getTestRuns(project.projectShortCode)
        val testCaseRuns = getTestCaseRuns(project.projectShortCode, testRuns.first().testRunNumber)
        val testCaseRun = testCaseRuns.first()

        // seeded from the test case
        assertEquals("Template starting point", testCaseRun.actualResult)

        // update independently
        val updateDTO = UpdateTestCaseRunDTO(
            status = TestCaseRunStatus.PASS,
            notes = "Worked fine",
            actualResult = "Checkout completed successfully"
        )

        mockMvc.perform(put("/api/v1/workspace/test-case-runs/${testCaseRun.testCaseRunID}")
            .contentType(MediaType.APPLICATION_JSON)
            .content(objectMapper.writeValueAsString(updateDTO)))
            .andExpect(status().isOk)

        val updatedTestCaseRuns = getTestCaseRuns(project.projectShortCode, testRuns.first().testRunNumber)
        assertEquals("Checkout completed successfully", updatedTestCaseRuns.first().actualResult)

        // original test case's actualResult is untouched
        val unchangedTestCase = getTestCases(project.projectShortCode).first { it.title == testCase.title }
        assertEquals("Template starting point", unchangedTestCase.actualResult)
    }
```

- [ ] **Step 7: Compile the test sources**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat compileTestKotlin`
Expected: `BUILD SUCCESSFUL`.

- [ ] **Step 8: Attempt to run the tests (expected to fail here — Docker absent, not a regression)**

Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat test --tests "*WorkspaceControllerTests*"`
Expected: fails with a Testcontainers/Docker-connection error. Confirm the failure is that, not a compile or assertion failure, then move on.

- [ ] **Step 9: Manual verification against the live dev backend**

With the backend running (`NONE` mode, from Task 1 Step 6), get a real project short code (`curl -s http://localhost:8080/api/v1/workspace/projects`), then:

```bash
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"title":"Manual Verify TC","description":"desc","testInstructions":"steps","preconditions":"pre","postconditions":"post","expectedResult":"expected","actualResult":"actual","propertyValues":{}}' \
  http://localhost:8080/api/v1/workspace/test-cases/<SHORT_CODE>
```

(If your properties are required, include their IDs in `propertyValues` — check `GET /api/v1/workspace/properties` first.) Then:

```bash
curl -s http://localhost:8080/api/v1/workspace/test-cases/<SHORT_CODE>
```

Expected: the new test case shows `"preconditions":"pre"`, `"postconditions":"post"`, `"expectedResult":"expected"`, `"actualResult":"actual"`. Clean up: find its `testCaseID` and `curl -X DELETE http://localhost:8080/api/v1/workspace/test-cases/<testCaseID>` (check the route pattern in `Routes.ts`/`WorkspaceController.kt` if unsure of the exact delete URL) so the shared dev DB stays clean.

- [ ] **Step 10: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add service/src/main/kotlin/com/cherry/cherryservice/services/WorkspaceService.kt service/src/test/kotlin/com/cherry/cherryservice/controllers/WorkspaceControllerTests.kt
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(service): persist test case pre/post-conditions and results, seed run actual result"
```

---

### Task 4: Frontend — model types and locale keys

**Files:**
- Modify: `client/app/models/types.ts` (`TestCase`, `CreateTestCase`, `TestCaseRun` interfaces)
- Modify: `client/app/locales/ru.ts`
- Modify: `client/app/locales/en.ts`

**Interfaces:**
- Produces: `TestCase.preconditions?: string`, `.postconditions?: string`, `.expectedResult?: string`, `.actualResult?: string`; `CreateTestCase.preconditions/postconditions/expectedResult/actualResult: string`; `TestCaseRun.actualResult?: string`. Locale keys `testCase.preconditions/postconditions/expectedResult/actualResult` (labels), `testCase.noPreconditions/noPostconditions/noExpectedResult/noActualResult` (detail-page fallback), `testCase.preconditionsPlaceholder/postconditionsPlaceholder/expectedResultPlaceholder/actualResultPlaceholder` (form placeholders). Tasks 5-7 consume these.

- [ ] **Step 1: Update `TestCase` interface in `client/app/models/types.ts`**

Find:

```ts
export interface TestCase {
	testCaseID: string
	projectID: string
	creationDate: number
	testCaseNumber: number
	title: string
	description?: string
	testInstructions?: string
	propertyValues: Record<string, string>
}
```

Replace with:

```ts
export interface TestCase {
	testCaseID: string
	projectID: string
	creationDate: number
	testCaseNumber: number
	title: string
	description?: string
	testInstructions?: string
	preconditions?: string
	postconditions?: string
	expectedResult?: string
	actualResult?: string
	propertyValues: Record<string, string>
}
```

- [ ] **Step 2: Update `CreateTestCase` interface**

Find:

```ts
export interface CreateTestCase extends Record<string, any> {
	title: string
	description: string
	testInstructions: string
	propertyValues: Record<string, string>
}
```

Replace with:

```ts
export interface CreateTestCase extends Record<string, any> {
	title: string
	description: string
	testInstructions: string
	preconditions: string
	postconditions: string
	expectedResult: string
	actualResult: string
	propertyValues: Record<string, string>
}
```

- [ ] **Step 3: Update `TestCaseRun` interface**

Find:

```ts
export interface TestCaseRun {
	testCaseRunID: string
	creationDate: number
	testCase: TestCase
	status: TestCaseRunStatus
	title: string
	description?: string
	testInstructions?: string
	notes?: string
}
```

Replace with:

```ts
export interface TestCaseRun {
	testCaseRunID: string
	creationDate: number
	testCase: TestCase
	status: TestCaseRunStatus
	title: string
	description?: string
	testInstructions?: string
	notes?: string
	actualResult?: string
}
```

- [ ] **Step 4: Add locale keys to `client/app/locales/ru.ts`**

Find (inside the `testCase` object):

```ts
		testInstructionsHelp: 'Введите инструкции для теста',
```

Replace with:

```ts
		testInstructionsHelp: 'Введите инструкции для теста',
		preconditions: 'Предусловия',
		postconditions: 'Постусловия',
		expectedResult: 'Ожидаемый результат',
		actualResult: 'Фактический результат',
		noPreconditions: 'Предусловия не указаны',
		noPostconditions: 'Постусловия не указаны',
		noExpectedResult: 'Ожидаемый результат не указан',
		noActualResult: 'Фактический результат не указан',
		preconditionsPlaceholder: 'Введите предусловия',
		postconditionsPlaceholder: 'Введите постусловия',
		expectedResultPlaceholder: 'Введите ожидаемый результат',
		actualResultPlaceholder: 'Введите фактический результат',
```

- [ ] **Step 5: Add locale keys to `client/app/locales/en.ts`**

Find (inside the `testCase` object):

```ts
		testInstructionsHelp: 'Enter the instructions for the test',
```

Replace with:

```ts
		testInstructionsHelp: 'Enter the instructions for the test',
		preconditions: 'Pre-conditions',
		postconditions: 'Post-conditions',
		expectedResult: 'Expected Result',
		actualResult: 'Actual Result',
		noPreconditions: 'No preconditions provided',
		noPostconditions: 'No postconditions provided',
		noExpectedResult: 'No expected result provided',
		noActualResult: 'No actual result provided',
		preconditionsPlaceholder: 'Enter preconditions',
		postconditionsPlaceholder: 'Enter postconditions',
		expectedResultPlaceholder: 'Enter expected result',
		actualResultPlaceholder: 'Enter actual result',
```

- [ ] **Step 6: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS — these are additive interface/locale changes with no existing call sites broken (unlike the backend's DTO changes, TypeScript interfaces with new optional fields don't break existing object literals of narrower shape... but `CreateTestCase`'s four new fields are NOT optional (`string`, not `string?`), so `TestCaseForm.tsx`'s existing `handleSubmit` object literal — which doesn't yet set these four fields — will now fail to typecheck as "missing properties." This is expected; Task 5 fixes it. If typecheck fails with anything OTHER than `TestCaseForm.tsx`'s `CreateTestCase` object literal missing the four new fields, treat that as a real problem.

- [ ] **Step 7: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add client/app/models/types.ts client/app/locales/ru.ts client/app/locales/en.ts
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): add pre/post-conditions and result fields to models, add locale keys"
```

(Commit despite the expected typecheck failure — Task 5 is the matching fix.)

---

### Task 5: Frontend — Test Case create/edit form

**Files:**
- Modify: `client/app/components/TestCaseForm.tsx`

**Interfaces:**
- Consumes: `testCase.preconditions/postconditions/expectedResult/actualResult` and their placeholder keys from Task 4.
- Produces: form submits a `CreateTestCase` object with all four new fields populated from the form.

- [ ] **Step 1: Add the four new fields between Description and Properties**

Find:

```tsx
			{/* Description Field */}
			<div>
				<label
					htmlFor="description"
					className="block text-base font-semibold text-gray-700"
				>
					{t('common.description')}
				</label>
				<textarea
					name="description"
					id="description"
					rows={3}
					defaultValue={defaultValues?.description}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.descriptionPlaceholder')}
				/>
			</div>

			{/* Properties Section */}
```

Replace with:

```tsx
			{/* Description Field */}
			<div>
				<label
					htmlFor="description"
					className="block text-base font-semibold text-gray-700"
				>
					{t('common.description')}
				</label>
				<textarea
					name="description"
					id="description"
					rows={3}
					defaultValue={defaultValues?.description}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.descriptionPlaceholder')}
				/>
			</div>

			{/* Pre-conditions Field */}
			<div>
				<label
					htmlFor="preconditions"
					className="block text-base font-semibold text-gray-700"
				>
					{t('testCase.preconditions')}
				</label>
				<textarea
					name="preconditions"
					id="preconditions"
					rows={3}
					defaultValue={defaultValues?.preconditions}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.preconditionsPlaceholder')}
				/>
			</div>

			{/* Post-conditions Field */}
			<div>
				<label
					htmlFor="postconditions"
					className="block text-base font-semibold text-gray-700"
				>
					{t('testCase.postconditions')}
				</label>
				<textarea
					name="postconditions"
					id="postconditions"
					rows={3}
					defaultValue={defaultValues?.postconditions}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.postconditionsPlaceholder')}
				/>
			</div>

			{/* Expected Result Field */}
			<div>
				<label
					htmlFor="expectedResult"
					className="block text-base font-semibold text-gray-700"
				>
					{t('testCase.expectedResult')}
				</label>
				<textarea
					name="expectedResult"
					id="expectedResult"
					rows={3}
					defaultValue={defaultValues?.expectedResult}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.expectedResultPlaceholder')}
				/>
			</div>

			{/* Actual Result Field */}
			<div>
				<label
					htmlFor="actualResult"
					className="block text-base font-semibold text-gray-700"
				>
					{t('testCase.actualResult')}
				</label>
				<textarea
					name="actualResult"
					id="actualResult"
					rows={3}
					defaultValue={defaultValues?.actualResult}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
					placeholder={t('testCase.actualResultPlaceholder')}
				/>
			</div>

			{/* Properties Section */}
```

- [ ] **Step 2: Wire the four fields into `handleSubmit`**

Find:

```tsx
		const testCase: CreateTestCase = {
			title: formData.get('title') as string,
			description: formData.get('description') as string,
			testInstructions: formData.get('testInstructions') as string,
			propertyValues,
		}
```

Replace with:

```tsx
		const testCase: CreateTestCase = {
			title: formData.get('title') as string,
			description: formData.get('description') as string,
			testInstructions: formData.get('testInstructions') as string,
			preconditions: formData.get('preconditions') as string,
			postconditions: formData.get('postconditions') as string,
			expectedResult: formData.get('expectedResult') as string,
			actualResult: formData.get('actualResult') as string,
			propertyValues,
		}
```

- [ ] **Step 3: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS (resolves Task 4's expected failure).

- [ ] **Step 4: Browser verification**

With the frontend dev server running (do not restart it): open `http://localhost:5173/test-cases/<SHORT_CODE>/new`, confirm the four new fields appear in order (Предусловия → Постусловия → Ожидаемый результат → Фактический результат) between Описание and Свойства, in both languages via the RU/EN switcher.

- [ ] **Step 5: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add client/app/components/TestCaseForm.tsx
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): add pre/post-conditions and result fields to test case form"
```

---

### Task 6: Frontend — Test Case detail page

**Files:**
- Modify: `client/app/routes/test-cases.$projectShortCode.$testCaseNumber._index.tsx`

**Interfaces:**
- Consumes: `testCase.preconditions/postconditions/expectedResult/actualResult` and `testCase.noPreconditions/noPostconditions/noExpectedResult/noActualResult` from Task 4.

- [ ] **Step 1: Insert four new sections between the Created/Description grid and the Properties section**

Find:

```tsx
					<div>
						<label className="block text-base font-semibold text-gray-700">
							{t('common.description')}
						</label>
						<div className="mt-1 text-sm text-gray-700">
							{testCase.description || t('testCase.noDescription')}
						</div>
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.properties')}
					</h3>
```

Replace with:

```tsx
					<div>
						<label className="block text-base font-semibold text-gray-700">
							{t('common.description')}
						</label>
						<div className="mt-1 text-sm text-gray-700">
							{testCase.description || t('testCase.noDescription')}
						</div>
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.preconditions')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.preconditions || t('testCase.noPreconditions')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.postconditions')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.postconditions || t('testCase.noPostconditions')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.expectedResult')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.expectedResult || t('testCase.noExpectedResult')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.actualResult')}
					</h3>
					<div className="mt-1 text-sm text-gray-700 whitespace-pre-wrap">
						{testCase.actualResult || t('testCase.noActualResult')}
					</div>
				</div>

				<div>
					<h3 className="text-xl font-semibold text-gray-900 mb-2">
						{t('testCase.properties')}
					</h3>
```

- [ ] **Step 2: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS.

- [ ] **Step 3: Browser verification**

Open a test case's detail page (create one via the form from Task 5 if none exists with these fields filled in) in both languages; confirm all four new sections render in order, with correct values or fallback text.

- [ ] **Step 4: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add "client/app/routes/test-cases.\$projectShortCode.\$testCaseNumber._index.tsx"
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): display pre/post-conditions and results on test case detail page"
```

---

### Task 7: Frontend — Test Case Run execution page

**Files:**
- Modify: `client/app/routes/test-runs.$projectShortCode.$testRunNumber.$testCaseNumber.tsx`

**Interfaces:**
- Consumes: `testCase.preconditions/postconditions/expectedResult/actualResult` and `testCase.actualResultPlaceholder` from Task 4; `TestCaseRun.actualResult` from Task 4.
- Produces: the run-update payload includes `actualResult`, submitted alongside `notes` and `status` to the same existing action/endpoint (`UpdateTestCaseRunDTO` from Task 2/3 already accepts it).

- [ ] **Step 1: Add `actualResult` to the local `UpdateTestCaseRun` interface**

Find:

```tsx
interface UpdateTestCaseRun extends Record<string, any> {
	status: TestCaseRunStatus
	notes?: string
}
```

Replace with:

```tsx
interface UpdateTestCaseRun extends Record<string, any> {
	status: TestCaseRunStatus
	notes?: string
	actualResult?: string
}
```

- [ ] **Step 2: Update `handleSave` to read and submit `actualResult`**

Find:

```tsx
	const handleSave = () => {
		const form = document.getElementById('testCaseForm') as HTMLFormElement
		const notes = new FormData(form).get('notes') as string

		const testCaseRunUpdate: UpdateTestCaseRun = {
			status: selectedStatus,
			notes,
		}
```

Replace with:

```tsx
	const handleSave = () => {
		const form = document.getElementById('testCaseForm') as HTMLFormElement
		const formData = new FormData(form)
		const notes = formData.get('notes') as string
		const actualResult = formData.get('actualResult') as string

		const testCaseRunUpdate: UpdateTestCaseRun = {
			status: selectedStatus,
			notes,
			actualResult,
		}
```

- [ ] **Step 3: Add three read-only sections (live-read from the nested Test Case) between Description and Test Instructions**

Find:

```tsx
				{testCaseRun.testCase.description && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('common.description')}
						</h2>
						<div className="prose prose-sm max-w-none">
							{testCaseRun.testCase.description}
						</div>
					</section>
				)}

				<section>
					<h2 className="text-xl font-semibold text-gray-900 mb-4">
						{t('testCase.testInstructions')}
					</h2>
```

Replace with:

```tsx
				{testCaseRun.testCase.description && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('common.description')}
						</h2>
						<div className="prose prose-sm max-w-none">
							{testCaseRun.testCase.description}
						</div>
					</section>
				)}

				{testCaseRun.testCase.preconditions && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.preconditions')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.preconditions}
						</div>
					</section>
				)}

				{testCaseRun.testCase.postconditions && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.postconditions')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.postconditions}
						</div>
					</section>
				)}

				{testCaseRun.testCase.expectedResult && (
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.expectedResult')}
						</h2>
						<div className="prose prose-sm max-w-none whitespace-pre-wrap">
							{testCaseRun.testCase.expectedResult}
						</div>
					</section>
				)}

				<section>
					<h2 className="text-xl font-semibold text-gray-900 mb-4">
						{t('testCase.testInstructions')}
					</h2>
```

- [ ] **Step 4: Add the editable Actual Result textarea before Notes, inside the same form**

Find:

```tsx
				<form id="testCaseForm">
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testRun.notes')}
						</h2>
						<textarea
							name="notes"
							defaultValue={testCaseRun.notes}
							className="w-full min-h-[100px] p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
							placeholder={t('testRun.notesPlaceholder')}
						/>
					</section>
				</form>
```

Replace with:

```tsx
				<form id="testCaseForm">
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testCase.actualResult')}
						</h2>
						<textarea
							name="actualResult"
							defaultValue={testCaseRun.actualResult}
							className="w-full min-h-[100px] p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
							placeholder={t('testCase.actualResultPlaceholder')}
						/>
					</section>
					<section>
						<h2 className="text-xl font-semibold text-gray-900 mb-4">
							{t('testRun.notes')}
						</h2>
						<textarea
							name="notes"
							defaultValue={testCaseRun.notes}
							className="w-full min-h-[100px] p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
							placeholder={t('testRun.notesPlaceholder')}
						/>
					</section>
				</form>
```

- [ ] **Step 5: Typecheck**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck`
Expected: PASS.

- [ ] **Step 6: Browser verification**

Create a test run including a test case that has preconditions/postconditions/expectedResult/actualResult filled in (from Task 5's verification test case). Open its execution page: confirm Pre-conditions/Post-conditions/Expected Result show read-only (matching the test case's current values), confirm Actual Result shows as an editable textarea pre-filled with the test case's actual-result value, edit it, click Save, reload the page, confirm the edited value persisted and the original test case's Actual Result (via its own detail page) is unchanged.

- [ ] **Step 7: Commit**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add "client/app/routes/test-runs.\$projectShortCode.\$testRunNumber.\$testCaseNumber.tsx"
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "feat(client): show pre/post-conditions and expected result, editable actual result, on test run execution page"
```

---

### Task 8: Final sweep — full bilingual verification

**Files:** none (verification only; fixes go in whichever file the check reveals a problem in).

- [ ] **Step 1: Full typecheck and compile**

Run: `cd "/d/22.05.2026 8 00/cherry/client" && npm run typecheck` — PASS.
Run: `cd "/d/22.05.2026 8 00/cherry/service" && JAVA_HOME="C:\Program Files\Android\Android Studio\jbr" ./gradlew.bat compileKotlin compileTestKotlin` — `BUILD SUCCESSFUL`.

- [ ] **Step 2: End-to-end regression walk, both languages**

In the browser, RU then EN: create a test case with all four new fields populated in the specified order; view its detail page (all four show correctly, correct order); edit it and confirm the four fields pre-fill correctly in the edit form; create a test run including it; open the run's execution page and confirm the three read-only fields match the test case and Actual Result is editable and pre-filled; edit and save Actual Result, confirm it persists independently of the test case's own Actual Result.

- [ ] **Step 3: Backward-compatibility check**

Find or create a test case with all four new fields left blank (e.g. one created via the API without them). Confirm its detail page shows the four "not specified" fallback texts without crashing, and its execution-page run (if any) simply omits the three optional read-only sections (since they're conditionally rendered) without crashing, and its Actual Result textarea is just empty (not "undefined" or broken).

- [ ] **Step 4: Cleanup**

Delete any test data created during verification (test cases, test runs) so the shared dev database returns to its state before this feature's manual testing.

- [ ] **Step 5: Commit (only if a fix was needed; otherwise skip)**

```bash
cd "/d/22.05.2026 8 00/cherry"
git add -A
git -c user.name="user" -c user.email="blatnoy658@gmail.com" commit -m "fix(client,service): address pre/post-conditions and results sweep findings"
```
