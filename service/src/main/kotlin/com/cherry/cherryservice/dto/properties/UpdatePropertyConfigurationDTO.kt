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
