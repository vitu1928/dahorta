package com.dahorta.api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class SelecaoComboItemPedido {

    @Column(name = "slot_id", nullable = false, length = 80)
    private String slotId;

    @Column(name = "slot_nome_snapshot", nullable = false, length = 120)
    private String slotNomeSnapshot;

    @Column(name = "produto_id", nullable = false)
    private Long produtoId;

    @Column(name = "nome_produto_snapshot", nullable = false, length = 150)
    private String nomeProdutoSnapshot;

    protected SelecaoComboItemPedido() {
    }

    public SelecaoComboItemPedido(String slotId, String slotNomeSnapshot, Long produtoId,
                                  String nomeProdutoSnapshot) {
        this.slotId = slotId;
        this.slotNomeSnapshot = slotNomeSnapshot;
        this.produtoId = produtoId;
        this.nomeProdutoSnapshot = nomeProdutoSnapshot;
    }

    public String getSlotId() {
        return slotId;
    }

    public String getSlotNomeSnapshot() {
        return slotNomeSnapshot;
    }

    public Long getProdutoId() {
        return produtoId;
    }

    public String getNomeProdutoSnapshot() {
        return nomeProdutoSnapshot;
    }
}
