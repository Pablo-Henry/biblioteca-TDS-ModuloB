package br.com.biblioteca.service;

import br.com.biblioteca.exception.RegraNegocioException;
import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.repository.LeitorRepository;
import java.util.List;

public class LeitorService {
    private final LeitorRepository leitores;

    public LeitorService(LeitorRepository leitores) {
        this.leitores = leitores;
    }

    public void cadastrar(Leitor leitor) {
        if (leitores.buscarPorMatricula(leitor.getMatricula()).isPresent()) {
            throw new RegraNegocioException("Matrícula já cadastrada: " + leitor.getMatricula());
        }
        leitores.salvar(leitor);
    }

    public Leitor buscar(String matricula) {
        return leitores.buscarPorMatricula(matricula)
                .orElseThrow(() -> new RegraNegocioException("Leitor não encontrado: " + matricula));
    }

    public List<Leitor> listar() {
        return leitores.listar();
    }
}
