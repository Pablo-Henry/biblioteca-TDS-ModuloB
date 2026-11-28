package br.com.biblioteca.model;

import br.com.biblioteca.politica.PoliticaEmprestimo;
import java.util.Objects;

public class Leitor {
    private final String matricula;
    private final String nome;
    private final PoliticaEmprestimo politica;

    public Leitor(String matricula, String nome, PoliticaEmprestimo politica) {
        this.matricula = Validacao.obrigatorio(matricula, "matrícula");
        this.nome = Validacao.obrigatorio(nome, "nome");
        this.politica = Objects.requireNonNull(politica, "politica");
    }

    public String getMatricula() { return matricula; }
    public String getNome() { return nome; }
    public PoliticaEmprestimo getPolitica() { return politica; }
}
