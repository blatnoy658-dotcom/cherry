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
