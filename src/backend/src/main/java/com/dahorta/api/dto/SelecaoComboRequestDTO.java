package com.dahorta.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record SelecaoComboRequestDTO(
        @NotBlank @Size(max = 80) String slotId,
        @NotNull @Positive Long produtoId
) {
}
