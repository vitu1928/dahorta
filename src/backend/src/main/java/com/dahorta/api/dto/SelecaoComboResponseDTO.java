package com.dahorta.api.dto;

public record SelecaoComboResponseDTO(
        String slotId,
        String slotNome,
        Long produtoId,
        String nomeProduto
) {
}
