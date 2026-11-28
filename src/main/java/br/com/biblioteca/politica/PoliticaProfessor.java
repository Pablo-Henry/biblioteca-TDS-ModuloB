package br.com.biblioteca.politica;

import java.math.BigDecimal;

public class PoliticaProfessor implements PoliticaEmprestimo {
    private static final int PRAZO_DIAS = 14;
    private static final int LIMITE = 5;
    private static final BigDecimal MULTA_DIARIA = new BigDecimal("0.50");

    @Override
    public int prazoEmDias() { return PRAZO_DIAS; }

    @Override
    public int limiteDeEmprestimos() { return LIMITE; }

    @Override
    public BigDecimal multaPorDia() { return MULTA_DIARIA; }
}
