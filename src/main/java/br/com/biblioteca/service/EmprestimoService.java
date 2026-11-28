package br.com.biblioteca.service;

import br.com.biblioteca.exception.RegraNegocioException;
import br.com.biblioteca.model.Emprestimo;
import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.model.Livro;
import br.com.biblioteca.repository.EmprestimoRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

public class EmprestimoService {
    private final LivroService livros;
    private final LeitorService leitores;
    private final EmprestimoRepository emprestimos;
    private final Clock relogio;

    public EmprestimoService(LivroService livros, LeitorService leitores,
            EmprestimoRepository emprestimos, Clock relogio) {
        this.livros = livros;
        this.leitores = leitores;
        this.emprestimos = emprestimos;
        this.relogio = relogio;
    }

    public Emprestimo emprestar(String matricula, String isbn) {
        Leitor leitor = leitores.buscar(matricula);
        Livro livro = livros.buscar(isbn);
        validarSituacaoDoLeitor(leitor, isbn);

        livro.retirarExemplar();
        Emprestimo emprestimo = new Emprestimo(leitor, livro, hoje());
        emprestimos.salvar(emprestimo);
        return emprestimo;
    }

    /** @return valor da multa; zero quando devolvido no prazo */
    public BigDecimal devolver(String matricula, String isbn) {
        Emprestimo emprestimo = buscarAberto(matricula, isbn);
        emprestimo.registrarDevolucao(hoje());
        emprestimo.getLivro().reporExemplar();
        emprestimos.salvar(emprestimo);
        return emprestimo.calcularMulta(hoje());
    }

    public List<Emprestimo> listarAbertos() {
        return emprestimos.listarAbertos();
    }

    public List<Emprestimo> listarAtrasados() {
        return emprestimos.listarAbertos().stream()
                .filter(e -> e.estaAtrasado(hoje()))
                .toList();
    }

    private void validarSituacaoDoLeitor(Leitor leitor, String isbn) {
        List<Emprestimo> abertos = emprestimos.listarAbertosPorLeitor(leitor.getMatricula());
        if (abertos.stream().anyMatch(e -> e.estaAtrasado(hoje()))) {
            throw new RegraNegocioException("Leitor possui empréstimo em atraso");
        }
        if (abertos.stream().anyMatch(e -> e.getLivro().getIsbn().equals(isbn))) {
            throw new RegraNegocioException("Leitor já está com este livro");
        }
        if (abertos.size() >= leitor.getPolitica().limiteDeEmprestimos()) {
            throw new RegraNegocioException("Limite de empréstimos atingido");
        }
    }

    private Emprestimo buscarAberto(String matricula, String isbn) {
        return emprestimos.listarAbertosPorLeitor(matricula).stream()
                .filter(e -> e.getLivro().getIsbn().equals(isbn))
                .findFirst()
                .orElseThrow(() -> new RegraNegocioException("Empréstimo em aberto não encontrado"));
    }

    private LocalDate hoje() {
        return LocalDate.now(relogio);
    }
}
