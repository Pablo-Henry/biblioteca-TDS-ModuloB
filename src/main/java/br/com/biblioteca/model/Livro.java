package br.com.biblioteca.model;

import br.com.biblioteca.exception.RegraNegocioException;

public class Livro {
    private final String isbn;
    private final String titulo;
    private final String autor;
    private final int totalExemplares;
    private int exemplaresDisponiveis;

    public Livro(String isbn, String titulo, String autor, int totalExemplares) {
        this.isbn = Validacao.obrigatorio(isbn, "ISBN");
        this.titulo = Validacao.obrigatorio(titulo, "título");
        this.autor = Validacao.obrigatorio(autor, "autor");
        if (totalExemplares < 1) {
            throw new RegraNegocioException("O livro deve ter ao menos um exemplar");
        }
        this.totalExemplares = totalExemplares;
        this.exemplaresDisponiveis = totalExemplares;
    }

    public void retirarExemplar() {
        if (exemplaresDisponiveis == 0) {
            throw new RegraNegocioException("Não há exemplares disponíveis de " + titulo);
        }
        exemplaresDisponiveis--;
    }

    public void reporExemplar() {
        if (exemplaresDisponiveis == totalExemplares) {
            throw new RegraNegocioException("Todos os exemplares já estão no acervo");
        }
        exemplaresDisponiveis++;
    }

    public String getIsbn() { return isbn; }
    public String getTitulo() { return titulo; }
    public String getAutor() { return autor; }
    public int getTotalExemplares() { return totalExemplares; }
    public int getExemplaresDisponiveis() { return exemplaresDisponiveis; }
}
