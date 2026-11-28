package br.com.biblioteca.service;

import br.com.biblioteca.exception.RegraNegocioException;
import br.com.biblioteca.model.Livro;
import br.com.biblioteca.repository.LivroRepository;
import java.util.List;
import java.util.Locale;

public class LivroService {
    private final LivroRepository livros;

    public LivroService(LivroRepository livros) {
        this.livros = livros;
    }

    public void cadastrar(Livro livro) {
        if (livros.buscarPorIsbn(livro.getIsbn()).isPresent()) {
            throw new RegraNegocioException("ISBN já cadastrado: " + livro.getIsbn());
        }
        livros.salvar(livro);
    }

    public Livro buscar(String isbn) {
        return livros.buscarPorIsbn(isbn)
                .orElseThrow(() -> new RegraNegocioException("Livro não encontrado: " + isbn));
    }

    public List<Livro> pesquisarPorTitulo(String trecho) {
        String termo = trecho.toLowerCase(Locale.ROOT);
        return livros.listar().stream()
                .filter(l -> l.getTitulo().toLowerCase(Locale.ROOT).contains(termo))
                .toList();
    }
}
