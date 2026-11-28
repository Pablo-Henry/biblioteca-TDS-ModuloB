package br.com.biblioteca.repository.memoria;

import br.com.biblioteca.model.Emprestimo;
import br.com.biblioteca.repository.EmprestimoRepository;
import java.util.ArrayList;
import java.util.List;

public class EmprestimoRepositoryMemoria implements EmprestimoRepository {
    private final List<Emprestimo> registros = new ArrayList<>();

    @Override
    public void salvar(Emprestimo emprestimo) {
        if (!registros.contains(emprestimo)) {
            registros.add(emprestimo);
        }
    }

    @Override
    public List<Emprestimo> listarAbertos() {
        return registros.stream().filter(Emprestimo::estaAberto).toList();
    }

    @Override
    public List<Emprestimo> listarAbertosPorLeitor(String matricula) {
        return listarAbertos().stream()
                .filter(e -> e.getLeitor().getMatricula().equals(matricula))
                .toList();
    }
}
