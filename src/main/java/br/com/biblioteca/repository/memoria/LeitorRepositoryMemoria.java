package br.com.biblioteca.repository.memoria;

import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.repository.LeitorRepository;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class LeitorRepositoryMemoria implements LeitorRepository {
    private final Map<String, Leitor> registros = new LinkedHashMap<>();

    @Override
    public void salvar(Leitor leitor) {
        registros.put(leitor.getMatricula(), leitor);
    }

    @Override
    public Optional<Leitor> buscarPorMatricula(String matricula) {
        return Optional.ofNullable(registros.get(matricula));
    }

    @Override
    public List<Leitor> listar() {
        return new ArrayList<>(registros.values());
    }
}
