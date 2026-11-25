package com.dahorta.api.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ItemPedidoRequestDTO(
        @NotNull @Positive Long produtoId,
        @Positive @Max(50) int quantidade,
        @Size(max = 40) List<@NotNull @Valid SelecaoComboRequestDTO> selecoesCombo
) {
    public ItemPedidoRequestDTO(Long produtoId, int quantidade) {
        this(produtoId, quantidade, List.of());
    }
}
