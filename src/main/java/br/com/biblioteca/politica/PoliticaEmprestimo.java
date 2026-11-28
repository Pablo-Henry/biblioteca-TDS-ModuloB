package br.com.biblioteca.politica;

import java.math.BigDecimal;

/** Strategy: regras de empréstimo que variam conforme o tipo de leitor. */
public interface PoliticaEmprestimo {
    int prazoEmDias();

    int limiteDeEmprestimos();

    BigDecimal multaPorDia();
}
