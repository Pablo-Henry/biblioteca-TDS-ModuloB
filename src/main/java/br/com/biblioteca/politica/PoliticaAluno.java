package br.com.biblioteca.politica;

import java.math.BigDecimal;

public class PoliticaAluno implements PoliticaEmprestimo {
    private static final int PRAZO_DIAS = 7;
    private static final int LIMITE = 3;
    private static final BigDecimal MULTA_DIARIA = new BigDecimal("1.00");

    @Override
    public int prazoEmDias() { return PRAZO_DIAS; }

    @Override
    public int limiteDeEmprestimos() { return LIMITE; }

    @Override
    public BigDecimal multaPorDia() { return MULTA_DIARIA; }
}
