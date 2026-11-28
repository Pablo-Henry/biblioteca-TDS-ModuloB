package br.com.biblioteca;

import br.com.biblioteca.model.Emprestimo;
import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.model.Livro;
import br.com.biblioteca.politica.PoliticaAluno;
import br.com.biblioteca.politica.PoliticaEmprestimo;
import br.com.biblioteca.politica.PoliticaProfessor;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MultaTest {
    private static final LocalDate RETIRADA = LocalDate.of(2026, 11, 1);

    private Emprestimo emprestimoPara(PoliticaEmprestimo politica) {
        return new Emprestimo(new Leitor("M1", "Leitor", politica),
                new Livro("111", "Livro", "Autor", 1), RETIRADA);
    }

    @Test
    @DisplayName("CT01 - aluno com 3 dias de atraso paga R$ 3,00")
    void multaDeAluno() {
        Emprestimo emprestimo = emprestimoPara(new PoliticaAluno());
        BigDecimal multa = emprestimo.calcularMulta(LocalDate.of(2026, 11, 11));
        assertEquals(new BigDecimal("3.00"), multa);
    }

    @Test
    @DisplayName("CT02 - professor com 3 dias de atraso paga R$ 1,50")
    void multaDeProfessor() {
        Emprestimo emprestimo = emprestimoPara(new PoliticaProfessor());
        BigDecimal multa = emprestimo.calcularMulta(LocalDate.of(2026, 11, 18));
        assertEquals(new BigDecimal("1.50"), multa);
    }

    @Test
    @DisplayName("CT03 - na data prevista a multa é zero")
    void semMultaNaDataPrevista() {
        Emprestimo emprestimo = emprestimoPara(new PoliticaAluno());
        BigDecimal multa = emprestimo.calcularMulta(LocalDate.of(2026, 11, 8));
        assertEquals(0, multa.signum());
    }

    @Test
    @DisplayName("CT04 - após a devolução a multa não aumenta")
    void multaCongeladaNaDevolucao() {
        Emprestimo emprestimo = emprestimoPara(new PoliticaAluno());
        emprestimo.registrarDevolucao(LocalDate.of(2026, 11, 10));
        BigDecimal multa = emprestimo.calcularMulta(LocalDate.of(2026, 12, 31));
        assertEquals(new BigDecimal("2.00"), multa);
    }
}
