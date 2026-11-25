package com.dahorta.api.service;

import com.dahorta.api.dto.MovimentacaoEstoqueRequestDTO;
import com.dahorta.api.entity.InsumoEstoque;
import com.dahorta.api.entity.MovimentacaoEstoque;
import com.dahorta.api.entity.PerfilUsuario;
import com.dahorta.api.entity.TipoMovimentacaoEstoque;
import com.dahorta.api.entity.Usuario;
import com.dahorta.api.repository.InsumoEstoqueRepository;
import com.dahorta.api.repository.MovimentacaoEstoqueRepository;
import com.dahorta.api.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.Authentication;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.ArgumentCaptor;

class EstoqueServiceTest {

    private InsumoEstoqueRepository insumoRepository;
    private MovimentacaoEstoqueRepository movimentacaoRepository;
    private UsuarioRepository usuarioRepository;
    private EstoqueService estoqueService;
    private Authentication authentication;
    private InsumoEstoque insumo;

    @BeforeEach
    void setUp() {
        insumoRepository = mock(InsumoEstoqueRepository.class);
        movimentacaoRepository = mock(MovimentacaoEstoqueRepository.class);
        usuarioRepository = mock(UsuarioRepository.class);
        estoqueService = new EstoqueService(insumoRepository, movimentacaoRepository, usuarioRepository);
        authentication = mock(Authentication.class);
        when(authentication.getName()).thenReturn("owner@dahorta.test");
        when(usuarioRepository.findByEmailIgnoreCase("owner@dahorta.test"))
                .thenReturn(Optional.of(new Usuario("Owner", "owner@dahorta.test", "hash", PerfilUsuario.ADMIN)));
        insumo = new InsumoEstoque("Tomate", "kg", new BigDecimal("10.000"), BigDecimal.ZERO);
        when(insumoRepository.findForUpdateById(1L)).thenReturn(Optional.of(insumo));
    }

    @Test
    void ajusteRegistraVariacaoNegativaEmVezDoSaldoAbsoluto() {
        estoqueService.movimentar(new MovimentacaoEstoqueRequestDTO(
                1L, TipoMovimentacaoEstoque.AJUSTE, new BigDecimal("4.000"), "Contagem física"), authentication);

        assertEquals(new BigDecimal("4.000"), insumo.getQuantidadeAtual());
        ArgumentCaptor<MovimentacaoEstoque> captor = ArgumentCaptor.forClass(MovimentacaoEstoque.class);
        verify(movimentacaoRepository).save(captor.capture());
        assertEquals(new BigDecimal("-6.000"), captor.getValue().getQuantidade());
    }

    @Test
    void ajusteRegistraVariacaoPositiva() {
        estoqueService.movimentar(new MovimentacaoEstoqueRequestDTO(
                1L, TipoMovimentacaoEstoque.AJUSTE, new BigDecimal("12.500"), null), authentication);

        assertEquals(new BigDecimal("12.500"), insumo.getQuantidadeAtual());
        ArgumentCaptor<MovimentacaoEstoque> captor = ArgumentCaptor.forClass(MovimentacaoEstoque.class);
        verify(movimentacaoRepository).save(captor.capture());
        assertEquals(new BigDecimal("2.500"), captor.getValue().getQuantidade());
    }
}
