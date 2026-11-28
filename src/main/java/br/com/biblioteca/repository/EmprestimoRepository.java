package br.com.biblioteca.repository;

import br.com.biblioteca.model.Emprestimo;
import java.util.List;

public interface EmprestimoRepository {
    void salvar(Emprestimo emprestimo);

    List<Emprestimo> listarAbertos();

    List<Emprestimo> listarAbertosPorLeitor(String matricula);
}
