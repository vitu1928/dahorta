package com.dahorta.api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "itens_pedido")
public class ItemPedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pedido_id", nullable = false)
    private Pedido pedido;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "produto_id", nullable = false)
    private Produto produto;

    @Column(name = "nome_produto_snapshot", nullable = false, length = 150)
    private String nomeProdutoSnapshot;

    @Column(name = "preco_unitario_snapshot", nullable = false, precision = 10, scale = 2)
    private BigDecimal precoUnitarioSnapshot;

    @Column(nullable = false)
    private int quantidade;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal subtotal;

    @ElementCollection
    @CollectionTable(name = "item_pedido_selecoes_combo", joinColumns = @JoinColumn(name = "item_pedido_id"))
    private List<SelecaoComboItemPedido> selecoesCombo = new ArrayList<>();

    protected ItemPedido() {
    }

    public ItemPedido(Produto produto, int quantidade, List<SelecaoComboItemPedido> selecoesCombo) {
        this.produto = produto;
        this.nomeProdutoSnapshot = produto.getNome();
        this.precoUnitarioSnapshot = produto.getPreco();
        this.quantidade = quantidade;
        this.subtotal = produto.getPreco().multiply(BigDecimal.valueOf(quantidade));
        if (selecoesCombo != null) {
            this.selecoesCombo.addAll(selecoesCombo);
        }
    }

    void associarPedido(Pedido pedido) {
        this.pedido = pedido;
    }

    public String getNomeProdutoSnapshot() {
        return nomeProdutoSnapshot;
    }

    public Produto getProduto() {
        return produto;
    }

    public BigDecimal getPrecoUnitarioSnapshot() {
        return precoUnitarioSnapshot;
    }

    public int getQuantidade() {
        return quantidade;
    }

    public BigDecimal getSubtotal() {
        return subtotal;
    }

    public List<SelecaoComboItemPedido> getSelecoesCombo() {
        return List.copyOf(selecoesCombo);
    }
}
