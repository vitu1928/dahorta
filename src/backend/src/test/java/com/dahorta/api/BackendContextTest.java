package com.dahorta.api;

import com.dahorta.api.repository.ConfiguracaoRestauranteRepository;
import com.dahorta.api.service.OptimisticLockVersionInitializer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:dahorta-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "dahorta.jwt.secret=test-only-secret-that-is-at-least-32-bytes-long",
        "OWNER_EMAIL=admin@dahorta.test",
        "OWNER_PASSWORD=SenhaAdmin123",
        "dahorta.team.kitchen.email=cozinha@dahorta.test",
        "dahorta.team.kitchen.password=SenhaCozinha123",
        "dahorta.team.delivery.email=entrega@dahorta.test",
        "dahorta.team.delivery.password=SenhaEntrega123"
})
@AutoConfigureMockMvc
class BackendContextTest {

    @Autowired
    private ConfiguracaoRestauranteRepository configuracaoRepository;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private OptimisticLockVersionInitializer versionInitializer;

    @Test
    void iniciaAplicacaoEProvisionaConfiguracaoDaLoja() {
        assertTrue(configuracaoRepository.findById(1L).orElseThrow().isAberto());
    }

    @Test
    void disponibilizaCatalogoInicialParaCheckout() throws Exception {
        String catalogo = mockMvc.perform(get("/api/v1/produtos"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertTrue(catalogo.contains("\"nome\":\"Chia Pudding de Coco\""));
    }

    @Test
    void persisteEscolhasDoComboNoPedido() throws Exception {
        String adminToken = login("admin@dahorta.test", "SenhaAdmin123");
        String suffix = java.util.UUID.randomUUID().toString();
        String optionJson = mockMvc.perform(post("/api/v1/admin/produtos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Opção %s",
                                  "descricao": "Opção de combo",
                                  "imagem": "",
                                  "categoria": "e2e",
                                  "preco": 10,
                                  "disponivel": true,
                                  "ingredientes": [],
                                  "comboSlots": [],
                                  "tempoPreparo": 5,
                                  "alergicos": []
                                }
                                """.formatted(suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long optionId = objectMapper.readTree(optionJson).get("id").asLong();

        String comboJson = mockMvc.perform(post("/api/v1/admin/produtos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Combo %s",
                                  "descricao": "Combo de teste",
                                  "imagem": "",
                                  "categoria": "combos",
                                  "preco": 100,
                                  "disponivel": true,
                                  "ingredientes": [],
                                  "comboSlots": [
                                    {
                                      "id": "slot-refeicao",
                                      "name": "Refeição",
                                      "type": "selectable",
                                      "products": ["%d"]
                                    }
                                  ],
                                  "tempoPreparo": 5,
                                  "alergicos": []
                                }
                                """.formatted(suffix, optionId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long comboId = objectMapper.readTree(comboJson).get("id").asLong();

        String customerToken = registrarCliente("combo-" + suffix + "@dahorta.test");
        mockMvc.perform(post("/api/v1/pedidos")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "itens": [{
                                    "produtoId": %d,
                                    "quantidade": 1,
                                    "selecoesCombo": [null]
                                  }],
                                  "metodoPagamento": "pix",
                                  "enderecoEntrega": {
                                    "rua": "Rua de Teste",
                                    "numero": "10",
                                    "bairro": "Centro",
                                    "cidade": "Campinas",
                                    "cep": "13000-000"
                                  }
                                }
                                """.formatted(comboId)))
                .andExpect(status().isBadRequest());

        String orderJson = mockMvc.perform(post("/api/v1/pedidos")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "itens": [{
                                    "produtoId": %d,
                                    "quantidade": 1,
                                    "selecoesCombo": [{
                                      "slotId": "slot-refeicao",
                                      "produtoId": %d
                                    }]
                                  }],
                                  "metodoPagamento": "pix",
                                  "enderecoEntrega": {
                                    "rua": "Rua de Teste",
                                    "numero": "10",
                                    "bairro": "Centro",
                                    "cidade": "Campinas",
                                    "cep": "13000-000"
                                  }
                                }
                                """.formatted(comboId, optionId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].slotId").value("slot-refeicao"))
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].slotNome").value("Refeição"))
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].produtoId").value(optionId))
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].nomeProduto").value("Opção " + suffix))
                .andReturn().getResponse().getContentAsString();
        long orderId = objectMapper.readTree(orderJson).get("id").asLong();

        mockMvc.perform(get("/api/v1/pedidos/{id}", orderId)
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].slotId").value("slot-refeicao"))
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].produtoId").value(optionId))
                .andExpect(jsonPath("$.itens[0].selecoesCombo[0].nomeProduto").value("Opção " + suffix));
    }

    @Test
    void registraClienteEmiteJwtEProtegePerfil() throws Exception {
        String email = "cliente-" + java.util.UUID.randomUUID() + "@dahorta.test";
        String resposta = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Cliente",
                                  "email": "%s",
                                  "senha": "SenhaForte123",
                                  "telefone": "11999999999"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.perfil").value("CLIENTE"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode tokenResponse = objectMapper.readTree(resposta);
        String token = tokenResponse.get("accessToken").asText();

        mockMvc.perform(get("/api/v1/usuarios/me")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.telefone").value("11999999999"));
    }

    @Test
    void persisteEnderecosEIsolaOsDadosPorCliente() throws Exception {
        String sufixo = java.util.UUID.randomUUID().toString();
        String primeiroEmail = "endereco-a-" + sufixo + "@dahorta.test";
        String segundoEmail = "endereco-b-" + sufixo + "@dahorta.test";
        String primeiroToken = registrarCliente(primeiroEmail);
        String segundoToken = registrarCliente(segundoEmail);

        String endereco = mockMvc.perform(post("/api/v1/enderecos")
                        .header("Authorization", "Bearer " + primeiroToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rotulo": "Casa",
                                  "rua": "Rua das Flores",
                                  "numero": "123",
                                  "complemento": "Apto 2",
                                  "bairro": "Centro",
                                  "cidade": "Campinas",
                                  "cep": "13000-000"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.cidade").value("Campinas"))
                .andReturn().getResponse().getContentAsString();
        long enderecoId = objectMapper.readTree(endereco).get("id").asLong();

        mockMvc.perform(get("/api/v1/enderecos")
                        .header("Authorization", "Bearer " + primeiroToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(enderecoId));
        mockMvc.perform(get("/api/v1/enderecos")
                        .header("Authorization", "Bearer " + segundoToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(put("/api/v1/enderecos/{id}", enderecoId)
                        .header("Authorization", "Bearer " + segundoToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rotulo": "Outro",
                                  "rua": "Rua do Centro",
                                  "numero": "9",
                                  "bairro": "Centro",
                                  "cidade": "Campinas",
                                  "cep": ""
                                }
                                """))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/enderecos/{id}", enderecoId)
                        .header("Authorization", "Bearer " + segundoToken))
                .andExpect(status().isNotFound());
        mockMvc.perform(put("/api/v1/enderecos/{id}", enderecoId)
                        .header("Authorization", "Bearer " + primeiroToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "rotulo": "Casa",
                                  "rua": "Rua das Flores",
                                  "numero": "321",
                                  "bairro": "Centro",
                                  "cidade": "Campinas",
                                  "cep": ""
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.numero").value("321"));
        mockMvc.perform(delete("/api/v1/enderecos/{id}", enderecoId)
                        .header("Authorization", "Bearer " + primeiroToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void provisionaEquipeComOsPerfisConfigurados() throws Exception {
        String kitchenToken = login("cozinha@dahorta.test", "SenhaCozinha123");
        mockMvc.perform(get("/api/v1/usuarios/me")
                        .header("Authorization", "Bearer " + kitchenToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil").value("COZINHA"));

        String deliveryToken = login("entrega@dahorta.test", "SenhaEntrega123");
        mockMvc.perform(get("/api/v1/usuarios/me")
                        .header("Authorization", "Bearer " + deliveryToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil").value("MOTOBOY"));
    }

    @Test
    void naoPermiteCriarCuponsComTokenDeCliente() throws Exception {
        String email = "cliente-" + java.util.UUID.randomUUID() + "@dahorta.test";
        String resposta = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Cliente","email":"%s","senha":"SenhaForte123"}
                                """.formatted(email)))
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(resposta).get("accessToken").asText();

        mockMvc.perform(post("/api/v1/cupons")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigo":"TESTE","tipo":"FIXO","valor":5,"ativo":true}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void listaInsumosAbaixoDoMinimoEPermiteAlterarDisponibilidadeDoProduto() throws Exception {
        String adminToken = login("admin@dahorta.test", "SenhaAdmin123");
        String insumoName = "Baixo-" + java.util.UUID.randomUUID();
        mockMvc.perform(post("/api/v1/estoque/insumos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "%s",
                                  "unidade": "un",
                                  "quantidadeInicial": 0,
                                  "quantidadeMinima": 1,
                                  "categoria": "Hortifruti",
                                  "observacoes": "Origem demonstrativa"
                                }
                                """.formatted(insumoName)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.categoria").value("Hortifruti"))
                .andExpect(jsonPath("$.observacoes").value("Origem demonstrativa"));

        String belowMinimum = mockMvc.perform(get("/api/v1/estoque/insumos/abaixo-minimo")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertTrue(belowMinimum.contains(insumoName));

        String productResponse = mockMvc.perform(post("/api/v1/produtos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Produto disponibilidade %s",
                                  "preco": 10.00,
                                  "disponivel": true,
                                  "ingredientes": [],
                                  "tempoPreparo": 12,
                                  "alergicos": ["Glúten"]
                                }
                                """.formatted(java.util.UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tempoPreparo").value(12))
                .andExpect(jsonPath("$.alergicos[0]").value("Glúten"))
                .andReturn().getResponse().getContentAsString();
        long productId = objectMapper.readTree(productResponse).get("id").asLong();

        mockMvc.perform(patch("/api/v1/produtos/{id}/disponibilidade", productId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"disponivel\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.disponivel").value(false));

        mockMvc.perform(patch("/api/v1/produtos/{id}/disponibilidade", productId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"disponivel\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.disponivel").value(true));
    }

    @Test
    void persisteDespesasEExpõeConfiguracaoPublicaDoCardapio() throws Exception {
        String adminToken = login("admin@dahorta.test", "SenhaAdmin123");
        String descricao = "Conta de teste " + java.util.UUID.randomUUID();

        String despesa = mockMvc.perform(post("/api/v1/admin/despesas")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoria": "Energia",
                                  "descricao": "%s",
                                  "valor": 125.50,
                                  "data": "2026-01-15",
                                  "recorrente": true,
                                  "status": "PENDENTE"
                                }
                                """.formatted(descricao)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.descricao").value(descricao))
                .andReturn().getResponse().getContentAsString();
        long despesaId = objectMapper.readTree(despesa).get("id").asLong();

        mockMvc.perform(get("/api/v1/admin/despesas")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + despesaId + ")].valor").value(125.5));

        mockMvc.perform(get("/api/v1/categorias"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/prato-do-dia"))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/v1/admin/restaurante/detalhes")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "DaHorta Teste",
                                  "tagline": "Configuração persistida",
                                  "phone": "11999999999",
                                  "whatsapp": "11999999999",
                                  "email": "teste@dahorta.test",
                                  "address": "Rua de teste, 1",
                                  "city": "Campinas",
                                  "deliveryFee": 15,
                                  "deliveryTime": "35-50",
                                  "minOrder": 20,
                                  "instagram": "@dahorta",
                                  "website": "dahorta.test",
                                  "priceValidityDays": 90
                                }
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/restaurante/detalhes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.priceValidityDays").value(90));
    }

    @Test
    void recebimentoDeCompraPersisteEAtualizaEstoque() throws Exception {
        String adminToken = login("admin@dahorta.test", "SenhaAdmin123");
        String suffix = java.util.UUID.randomUUID().toString();
        String fornecedor = mockMvc.perform(post("/api/v1/admin/fornecedores")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Fornecedor %s",
                                  "telefone": "11999999999",
                                  "email": "%s@dahorta.test",
                                  "endereco": "Rua de teste"
                                }
                                """.formatted(suffix, suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long fornecedorId = objectMapper.readTree(fornecedor).get("id").asLong();

        String insumo = mockMvc.perform(post("/api/v1/estoque/insumos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Insumo de compra %s",
                                  "unidade": "kg",
                                  "quantidadeInicial": 1,
                                  "quantidadeMinima": 0.5
                                }
                                """.formatted(suffix)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long insumoId = objectMapper.readTree(insumo).get("id").asLong();

        mockMvc.perform(post("/api/v1/admin/compras")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fornecedorId": %d,
                                  "observacao": "Compra de teste",
                                  "itens": [{"insumoId": %d, "quantidade": 2.5, "precoUnitario": 4.20}]
                                }
                                """.formatted(fornecedorId, insumoId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(10.5))
                .andExpect(jsonPath("$.itens[0].subtotal").value(10.5));

        mockMvc.perform(get("/api/v1/estoque/insumos")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + insumoId + ")].quantidadeAtual").value(3.5));

        mockMvc.perform(get("/api/v1/admin/compras")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fornecedorId").value(fornecedorId));
    }

    @Test
    void checkoutValidaLojaEAplicaCupomComBaixaDeEstoque() throws Exception {
        String adminToken = login("admin@dahorta.test", "SenhaAdmin123");
        String insumoJson = mockMvc.perform(post("/api/v1/estoque/insumos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Abacate-%s",
                                  "unidade": "un",
                                  "quantidadeInicial": 10,
                                  "quantidadeMinima": 1
                                }
                                """.formatted(java.util.UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long insumoId = objectMapper.readTree(insumoJson).get("id").asLong();

        String produtoJson = mockMvc.perform(post("/api/v1/admin/produtos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nome": "Bowl de teste %s",
                                  "descricao": "Bowl",
                                  "categoria": "Bowls",
                                  "preco": 32.50,
                                  "disponivel": true,
                                  "ingredientes": [{"insumoId": %d, "quantidade": 2}]
                                }
                                """.formatted(java.util.UUID.randomUUID(), insumoId)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long produtoId = objectMapper.readTree(produtoJson).get("id").asLong();

        String couponCode = "T-" + java.util.UUID.randomUUID().toString().replace("-", "");
        mockMvc.perform(post("/api/v1/cupons")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "codigo": "%s",
                                  "tipo": "FIXO",
                                  "valor": 5,
                                  "limiteUsos": 1,
                                  "ativo": true
                                }
                                """.formatted(couponCode)))
                .andExpect(status().isCreated());

        jdbcTemplate.update("UPDATE insumos_estoque SET versao = NULL WHERE id = ?", insumoId);
        jdbcTemplate.update("UPDATE cupons SET versao = NULL WHERE UPPER(codigo) = UPPER(?)", couponCode);
        versionInitializer.run(new DefaultApplicationArguments(new String[0]));

        String clienteEmail = "checkout-" + java.util.UUID.randomUUID() + "@dahorta.test";
        String clienteJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Cliente Checkout","email":"%s","senha":"SenhaCliente123"}
                                """.formatted(clienteEmail)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String clienteToken = objectMapper.readTree(clienteJson).get("accessToken").asText();

        mockMvc.perform(patch("/api/v1/restaurante")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"aberto\":false}"))
                .andExpect(status().isOk());

        String pedidoRequest = """
                {
                  "itens": [{"produtoId": %d, "quantidade": 2}],
                  "metodoPagamento": "pix",
                  "enderecoEntrega": {
                    "rua": "Rua de Teste",
                    "numero": "10",
                    "bairro": "Centro",
                    "cidade": "São Paulo",
                    "cep": "01000-000"
                  },
                  "cupomCodigo": "%s"
                }
                """.formatted(produtoId, "TESTE-INVALIDO");
        mockMvc.perform(post("/api/v1/pedidos")
                        .header("Authorization", "Bearer " + clienteToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pedidoRequest))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/v1/restaurante")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"aberto\":true}"))
                .andExpect(status().isOk());

        pedidoRequest = pedidoRequest.replace("TESTE-INVALIDO", couponCode);
        String pedidoJson = mockMvc.perform(post("/api/v1/pedidos")
                        .header("Authorization", "Bearer " + clienteToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pedidoRequest))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subtotal").value(65.0))
                .andExpect(jsonPath("$.desconto").value(5.0))
                .andExpect(jsonPath("$.taxaEntrega").value(6.0))
                .andExpect(jsonPath("$.total").value(66.0))
                .andReturn().getResponse().getContentAsString();
        long pedidoId = objectMapper.readTree(pedidoJson).get("id").asLong();

        mockMvc.perform(get("/api/v1/pedidos/" + pedidoId)
                        .header("Authorization", "Bearer " + clienteToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RECEBIDO"));

        MvcResult sse = mockMvc.perform(get("/api/v1/pedidos/" + pedidoId + "/eventos")
                        .header("Authorization", "Bearer " + clienteToken))
                .andExpect(request().asyncStarted())
                .andReturn();
        assertTrue(sse.getResponse().getContentType().startsWith("text/event-stream"));
        assertTrue(sse.getResponse().getContentAsString().contains("RECEBIDO"));

        mockMvc.perform(patch("/api/v1/pedidos/" + pedidoId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"EM_PREPARO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EM_PREPARO"));
        assertTrue(sse.getResponse().getContentAsString().contains("EM_PREPARO"));

        mockMvc.perform(post("/api/v1/pedidos")
                        .header("Authorization", "Bearer " + clienteToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pedidoRequest))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/estoque/insumos")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].quantidadeAtual").value(6.0));

        mockMvc.perform(get("/api/v1/cupons")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].usosRealizados").value(1));
    }

    private String login(String email, String senha) throws Exception {
        String resposta = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","senha":"%s"}
                                """.formatted(email, senha)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(resposta).get("accessToken").asText();
    }

    private String registrarCliente(String email) throws Exception {
        String resposta = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nome":"Cliente","email":"%s","senha":"SenhaForte123"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(resposta).get("accessToken").asText();
    }
}
