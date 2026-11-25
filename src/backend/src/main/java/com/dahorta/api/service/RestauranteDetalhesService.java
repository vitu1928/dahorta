package com.dahorta.api.service;

import com.dahorta.api.dto.InformacaoRestauranteDTO;
import com.dahorta.api.entity.InformacaoRestaurante;
import com.dahorta.api.repository.InformacaoRestauranteRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
public class RestauranteDetalhesService {
    private final InformacaoRestauranteRepository repository;
    public RestauranteDetalhesService(InformacaoRestauranteRepository repository) { this.repository = repository; }

    @Transactional(readOnly = true)
    public InformacaoRestauranteDTO buscar() {
        return repository.findById(1L).map(this::dto).orElse(null);
    }

    @Transactional(readOnly = true)
    public BigDecimal taxaEntrega(BigDecimal fallback) {
        return repository.findById(1L)
                .map(info -> BigDecimal.valueOf(info.getTaxaEntrega()))
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public BigDecimal pedidoMinimo() {
        return repository.findById(1L)
                .map(info -> BigDecimal.valueOf(info.getPedidoMinimo()))
                .orElse(BigDecimal.ZERO);
    }

    @Transactional
    public InformacaoRestauranteDTO atualizar(InformacaoRestauranteDTO dto) {
        InformacaoRestaurante info = repository.findById(1L).orElseGet(InformacaoRestaurante::new);
        info.atualizar(dto.name(), dto.tagline(), dto.phone(), dto.whatsapp(), dto.email(), dto.address(),
                dto.city(), dto.deliveryFee(), dto.deliveryTime(), dto.minOrder(), dto.instagram(), dto.website(),
                dto.priceValidityDays());
        return dto(repository.save(info));
    }

    private InformacaoRestauranteDTO dto(InformacaoRestaurante info) {
        return new InformacaoRestauranteDTO(info.getNome(), info.getSlogan(), info.getTelefone(),
                info.getWhatsapp(), info.getEmail(), info.getEndereco(), info.getCidade(),
                info.getTaxaEntrega(), info.getTempoEntrega(), info.getPedidoMinimo(),
                info.getInstagram(), info.getWebsite(), info.getPriceValidityDays());
    }
}
