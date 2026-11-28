package br.com.biblioteca.repository;

import br.com.biblioteca.model.Leitor;
import java.util.List;
import java.util.Optional;

public interface LeitorRepository {
    void salvar(Leitor leitor);

    Optional<Leitor> buscarPorMatricula(String matricula);

    List<Leitor> listar();
}
