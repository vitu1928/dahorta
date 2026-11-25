package com.dahorta.api.service;

import com.dahorta.api.dto.AtualizarStatusPedidoRequestDTO;
import com.dahorta.api.dto.CriarPedidoRequestDTO;
import com.dahorta.api.dto.EnderecoEntregaRequestDTO;
import com.dahorta.api.dto.ItemPedidoRequestDTO;
import com.dahorta.api.dto.SelecaoComboRequestDTO;
import com.dahorta.api.entity.MetodoPagamento;
import com.dahorta.api.entity.ConfiguracaoRestaurante;
import com.dahorta.api.entity.IngredienteProduto;
import com.dahorta.api.entity.InsumoEstoque;
import com.dahorta.api.entity.PerfilUsuario;
import com.dahorta.api.entity.Pedido;
import com.dahorta.api.entity.Produto;
import com.dahorta.api.entity.StatusPedido;
import com.dahorta.api.entity.Usuario;
import com.dahorta.api.repository.PedidoRepository;
import com.dahorta.api.repository.ProdutoRepository;
import com.dahorta.api.repository.CupomRepository;
import com.dahorta.api.repository.ConfiguracaoRestauranteRepository;
import com.dahorta.api.repository.InsumoEstoqueRepository;
import com.dahorta.api.repository.MovimentacaoEstoqueRepository;
import com.dahorta.api.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.eq;

class PedidoServiceTest {

    private PedidoRepository pedidoRepository;
    private ProdutoRepository produtoRepository;
    private UsuarioRepository usuarioRepository;
    private ConfiguracaoRestauranteRepository configuracaoRepository;
    private RestauranteDetalhesService restauranteDetalhesService;
    private InsumoEstoqueRepository insumoRepository;
    private ConfiguracaoRestaurante configuracao;
    private PedidoService pedidoService;
    private Authentication authentication;

    @BeforeEach
    void setUp() {
        pedidoRepository = mock(PedidoRepository.class);
        produtoRepository = mock(ProdutoRepository.class);
        usuarioRepository = mock(UsuarioRepository.class);
        insumoRepository = mock(InsumoEstoqueRepository.class);
        configuracaoRepository = mock(ConfiguracaoRestauranteRepository.class);
        restauranteDetalhesService = mock(RestauranteDetalhesService.class);
        when(restauranteDetalhesService.taxaEntrega(new BigDecimal("15.00")))
                .thenReturn(new BigDecimal("15.00"));
        when(restauranteDetalhesService.pedidoMinimo()).thenReturn(BigDecimal.ZERO);
        configuracao = mock(ConfiguracaoRestaurante.class);
        when(configuracao.isAberto()).thenReturn(true);
        when(configuracaoRepository.findForReadById(1L)).thenReturn(Optional.of(configuracao));
        pedidoService = new PedidoService(
                pedidoRepository,
                produtoRepository,
                usuarioRepository,
                insumoRepository,
                mock(MovimentacaoEstoqueRepository.class),
                mock(CupomRepository.class),
                configuracaoRepository,
                mock(CupomService.class),
                mock(PedidoEventPublisher.class),
                restauranteDetalhesService,
                new ObjectMapper(),
                new BigDecimal("15.00"));
        authentication = mock(Authentication.class);
        when(authentication.getName()).thenReturn("cliente@dahorta.test");
    }

    @Test
    void criarRecalculaTotalComPrecoDoCatalogo() {
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        Produto produto = new Produto("Bowl", new BigDecimal("32.50"), true);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(produto));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 2)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO(
                        "Casa", "Rua das Flores", "10", null, "Centro", "São Paulo", "01000-000"),
                null,
                null);

        var response = pedidoService.criar(request, authentication);

        assertEquals(new BigDecimal("65.00"), response.subtotal());
        assertEquals(new BigDecimal("15.00"), response.taxaEntrega());
        assertEquals(new BigDecimal("80.00"), response.total());
        assertNotNull(response.codigoEntrega());
        assertEquals(6, response.codigoEntrega().length());
    }

    @Test
    void criarPersisteEDevolveSelecoesDoCombo() {
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        Produto combo = mock(Produto.class);
        when(combo.isDisponivel()).thenReturn(true);
        when(combo.getNome()).thenReturn("Combo");
        when(combo.getPreco()).thenReturn(new BigDecimal("45.00"));
        when(combo.getId()).thenReturn(10L);
        when(combo.getComboSlotsJson()).thenReturn(
                "[{\"id\":\"slot-refeicao\",\"name\":\"Refeição\",\"products\":[\"11\",\"12\"]}]");
        when(combo.getIngredientes()).thenReturn(List.of());

        Produto refeicao = mock(Produto.class);
        when(refeicao.isDisponivel()).thenReturn(true);
        when(refeicao.getNome()).thenReturn("Bowl de Grão");
        when(refeicao.getPreco()).thenReturn(new BigDecimal("20.00"));
        when(refeicao.getId()).thenReturn(11L);
        when(refeicao.getIngredientes()).thenReturn(List.of());

        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(combo));
        when(produtoRepository.findById(11L)).thenReturn(Optional.of(refeicao));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(invocation -> invocation.getArgument(0));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 1,
                        List.of(new SelecaoComboRequestDTO("slot-refeicao", 11L)))),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "10", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        var response = pedidoService.criar(request, authentication);

        assertEquals(1, response.itens().get(0).selecoesCombo().size());
        assertEquals("slot-refeicao", response.itens().get(0).selecoesCombo().get(0).slotId());
        assertEquals("Refeição", response.itens().get(0).selecoesCombo().get(0).slotNome());
        assertEquals(11L, response.itens().get(0).selecoesCombo().get(0).produtoId());
        assertEquals("Bowl de Grão", response.itens().get(0).selecoesCombo().get(0).nomeProduto());
    }

    @Test
    void rejeitaPedidoAbaixoDoMinimoPersistido() {
        when(restauranteDetalhesService.pedidoMinimo()).thenReturn(new BigDecimal("40.00"));
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        Produto produto = new Produto("Bowl", new BigDecimal("32.50"), true);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(produto));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 1)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "10", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> pedidoService.criar(request, authentication));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(pedidoRepository, never()).save(any());
    }

    @Test
    void usaTaxaDeEntregaPersistidaEmVezDoFallback() {
        when(restauranteDetalhesService.taxaEntrega(new BigDecimal("15.00")))
                .thenReturn(new BigDecimal("4.50"));
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        Produto produto = new Produto("Bowl", new BigDecimal("32.50"), true);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(produto));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(invocation -> invocation.getArgument(0));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 1)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "10", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        var response = pedidoService.criar(request, authentication);

        assertEquals(new BigDecimal("4.50"), response.taxaEntrega());
        assertEquals(new BigDecimal("37.00"), response.total());
    }

    @Test
    void clienteNaoPodeAlterarStatusDoPedido() {
        Usuario cliente = mock(Usuario.class);
        when(cliente.getPerfil()).thenReturn(PerfilUsuario.CLIENTE);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> pedidoService.atualizarStatus(
                        1L,
                        new AtualizarStatusPedidoRequestDTO(StatusPedido.EM_PREPARO),
                        authentication));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(pedidoRepository, never()).save(any());
    }

    @Test
    void cozinhaContinuaVendoPedidosProntosAguardandoMotoboy() {
        Usuario cozinha = new Usuario("Cozinha", "cozinha@dahorta.test", "hash", PerfilUsuario.COZINHA);
        when(authentication.getName()).thenReturn("cozinha@dahorta.test");
        when(usuarioRepository.findByEmailIgnoreCase("cozinha@dahorta.test")).thenReturn(Optional.of(cozinha));
        when(pedidoRepository.findAllByStatusInOrderByCriadoEmAsc(any())).thenReturn(List.of());

        pedidoService.listar(authentication);

        verify(pedidoRepository).findAllByStatusInOrderByCriadoEmAsc(eq(List.of(
                StatusPedido.RECEBIDO, StatusPedido.EM_PREPARO, StatusPedido.PRONTO_ENTREGA)));
    }

    @Test
    void clientePodeGerarNovoCodigoAntesDaSaidaParaEntrega() {
        Usuario cliente = mock(Usuario.class);
        when(cliente.getId()).thenReturn(7L);
        when(cliente.getPerfil()).thenReturn(PerfilUsuario.CLIENTE);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        Pedido pedido = mock(Pedido.class);
        when(pedido.getCliente()).thenReturn(cliente);
        when(pedido.getStatus()).thenReturn(StatusPedido.PRONTO_ENTREGA);
        when(pedidoRepository.findForUpdateById(1L)).thenReturn(Optional.of(pedido));
        when(pedidoRepository.save(pedido)).thenReturn(pedido);

        String codigo = pedidoService.gerarNovoCodigoEntrega(1L, authentication);

        assertEquals(6, codigo.length());
        verify(pedido).atualizarCodigoEntregaHash(anyString(), any());
        verify(pedidoRepository).save(pedido);
    }

    @Test
    void clienteNaoPodeGerarCodigoDePedidoAlheio() {
        Usuario clienteAutenticado = mock(Usuario.class);
        when(clienteAutenticado.getId()).thenReturn(7L);
        when(clienteAutenticado.getPerfil()).thenReturn(PerfilUsuario.CLIENTE);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test"))
                .thenReturn(Optional.of(clienteAutenticado));
        Usuario donoDoPedido = mock(Usuario.class);
        when(donoDoPedido.getId()).thenReturn(8L);
        Pedido pedido = mock(Pedido.class);
        when(pedido.getCliente()).thenReturn(donoDoPedido);
        when(pedidoRepository.findForUpdateById(1L)).thenReturn(Optional.of(pedido));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> pedidoService.gerarNovoCodigoEntrega(1L, authentication));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(pedidoRepository, never()).save(any());
    }

    @Test
    void clientePodeRecuperarCodigoDuranteEntregaEmAndamento() {
        Usuario cliente = mock(Usuario.class);
        when(cliente.getId()).thenReturn(7L);
        when(cliente.getPerfil()).thenReturn(PerfilUsuario.CLIENTE);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        Pedido pedido = mock(Pedido.class);
        when(pedido.getCliente()).thenReturn(cliente);
        when(pedido.getStatus()).thenReturn(StatusPedido.SAIU_ENTREGA);
        when(pedidoRepository.findForUpdateById(1L)).thenReturn(Optional.of(pedido));
        when(pedidoRepository.save(pedido)).thenReturn(pedido);

        String codigo = pedidoService.gerarNovoCodigoEntrega(1L, authentication);

        assertEquals(6, codigo.length());
        verify(pedido).atualizarCodigoEntregaHash(anyString(), any());
        verify(pedidoRepository).save(pedido);
    }

    @Test
    void cozinhaNaoPodePularEtapaDoPedido() {
        Usuario cozinha = mock(Usuario.class);
        when(cozinha.getPerfil()).thenReturn(PerfilUsuario.COZINHA);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cozinha));

        Pedido pedido = mock(Pedido.class);
        when(pedido.getStatus()).thenReturn(StatusPedido.RECEBIDO);
        when(pedidoRepository.findForUpdateById(1L)).thenReturn(Optional.of(pedido));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> pedidoService.atualizarStatus(
                        1L,
                        new AtualizarStatusPedidoRequestDTO(StatusPedido.PRONTO_ENTREGA),
                        authentication));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(pedidoRepository, never()).save(any());
    }

    @Test
    void naoCriaPedidoQuandoRestauranteEstaFechado() {
        when(configuracao.isAberto()).thenReturn(false);
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test"))
                .thenReturn(Optional.of(new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE)));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 1)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "1", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> pedidoService.criar(request, authentication));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(produtoRepository, never()).findById(10L);
    }

    @Test
    void checkoutDebitaInsumosEmMovimentoAtomico() {
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        InsumoEstoque insumo = mock(InsumoEstoque.class);
        when(insumo.getId()).thenReturn(99L);
        when(insumo.isAtivo()).thenReturn(true);
        when(insumo.getQuantidadeAtual()).thenReturn(new BigDecimal("10.000"));
        when(insumoRepository.findForUpdateById(99L)).thenReturn(Optional.of(insumo));
        Produto produto = new Produto("Bowl", new BigDecimal("32.50"), true);
        produto.getIngredientes().add(new IngredienteProduto(insumo, new BigDecimal("2.000")));
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(produto));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(invocation -> invocation.getArgument(0));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 2)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "1", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        pedidoService.criar(request, authentication);

        verify(insumo).definirQuantidade(new BigDecimal("6.000"));
    }

    @Test
    void naoCriaPedidoQuandoEstoqueEhInsuficiente() {
        Usuario cliente = new Usuario("Cliente", "cliente@dahorta.test", "hash", PerfilUsuario.CLIENTE);
        InsumoEstoque insumo = mock(InsumoEstoque.class);
        when(insumo.getId()).thenReturn(99L);
        when(insumo.isAtivo()).thenReturn(true);
        when(insumo.getNome()).thenReturn("Abacate");
        when(insumo.getQuantidadeAtual()).thenReturn(new BigDecimal("1.000"));
        when(insumoRepository.findForUpdateById(99L)).thenReturn(Optional.of(insumo));
        Produto produto = new Produto("Bowl", new BigDecimal("32.50"), true);
        produto.getIngredientes().add(new IngredienteProduto(insumo, new BigDecimal("2.000")));
        when(usuarioRepository.findByEmailIgnoreCase("cliente@dahorta.test")).thenReturn(Optional.of(cliente));
        when(produtoRepository.findById(10L)).thenReturn(Optional.of(produto));
        CriarPedidoRequestDTO request = new CriarPedidoRequestDTO(
                List.of(new ItemPedidoRequestDTO(10L, 1)),
                MetodoPagamento.PIX,
                new EnderecoEntregaRequestDTO("Casa", "Rua", "1", null, "Centro", "Cidade", "01000-000"),
                null,
                null);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class, () -> pedidoService.criar(request, authentication));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(pedidoRepository, never()).save(any());
    }
}
