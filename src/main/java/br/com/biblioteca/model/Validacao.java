package br.com.biblioteca.model;

import br.com.biblioteca.exception.RegraNegocioException;

final class Validacao {
    private Validacao() {
    }

    static String obrigatorio(String valor, String campo) {
        if (valor == null || valor.isBlank()) {
            throw new RegraNegocioException("Campo obrigatório: " + campo);
        }
        return valor.trim();
    }
}
