package br.com.biblioteca.repository;

import br.com.biblioteca.model.Livro;
import java.util.List;
import java.util.Optional;

public interface LivroRepository {
    void salvar(Livro livro);

    Optional<Livro> buscarPorIsbn(String isbn);

    List<Livro> listar();
}
