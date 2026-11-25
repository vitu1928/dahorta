package com.dahorta.api.dto;

import java.math.BigDecimal;
import java.util.List;

public record ItemPedidoResponseDTO(
        String nomeProduto,
        BigDecimal precoUnitario,
        int quantidade,
        BigDecimal subtotal,
        Long produtoId,
        String imagem,
        List<SelecaoComboResponseDTO> selecoesCombo
) {
}
