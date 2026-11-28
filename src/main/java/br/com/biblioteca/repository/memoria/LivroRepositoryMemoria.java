package br.com.biblioteca.repository.memoria;

import br.com.biblioteca.model.Livro;
import br.com.biblioteca.repository.LivroRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class LivroRepositoryMemoria implements LivroRepository {
    private final Map<String, Livro> registros = new LinkedHashMap<>();

    @Override
    public void salvar(Livro livro) {
        registros.put(livro.getIsbn(), livro);
    }

    @Override
    public Optional<Livro> buscarPorIsbn(String isbn) {
        return Optional.ofNullable(registros.get(isbn));
    }

    @Override
    public List<Livro> listar() {
        return new ArrayList<>(registros.values());
    }
}
