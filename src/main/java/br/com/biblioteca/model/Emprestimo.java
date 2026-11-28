package br.com.biblioteca.model;

import br.com.biblioteca.exception.RegraNegocioException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public class Emprestimo {
    private final Leitor leitor;
    private final Livro livro;
    private final LocalDate dataEmprestimo;
    private final LocalDate dataPrevista;
    private LocalDate dataDevolucao;

    public Emprestimo(Leitor leitor, Livro livro, LocalDate dataEmprestimo) {
        this.leitor = leitor;
        this.livro = livro;
        this.dataEmprestimo = dataEmprestimo;
        this.dataPrevista = dataEmprestimo.plusDays(leitor.getPolitica().prazoEmDias());
    }

    public boolean estaAberto() {
        return dataDevolucao == null;
    }

    public boolean estaAtrasado(LocalDate hoje) {
        return estaAberto() && hoje.isAfter(dataPrevista);
    }

    public void registrarDevolucao(LocalDate data) {
        if (!estaAberto()) {
            throw new RegraNegocioException("Empréstimo já devolvido");
        }
        if (data.isBefore(dataEmprestimo)) {
            throw new RegraNegocioException("Devolução anterior à data do empréstimo");
        }
        dataDevolucao = data;
    }

    /** Multa acumulada até a devolução ou, se ainda aberto, até a data informada. */
    public BigDecimal calcularMulta(LocalDate hoje) {
        LocalDate fim = estaAberto() ? hoje : dataDevolucao;
        long diasDeAtraso = Math.max(0, ChronoUnit.DAYS.between(dataPrevista, fim));
        return leitor.getPolitica().multaPorDia().multiply(BigDecimal.valueOf(diasDeAtraso));
    }

    public Leitor getLeitor() { return leitor; }
    public Livro getLivro() { return livro; }
    public LocalDate getDataEmprestimo() { return dataEmprestimo; }
    public LocalDate getDataPrevista() { return dataPrevista; }
    public LocalDate getDataDevolucao() { return dataDevolucao; }
}
