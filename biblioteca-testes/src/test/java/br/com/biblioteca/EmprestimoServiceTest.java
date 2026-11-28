package br.com.biblioteca;

import br.com.biblioteca.exception.RegraNegocioException;
import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.model.Livro;
import br.com.biblioteca.politica.PoliticaAluno;
import br.com.biblioteca.repository.memoria.EmprestimoRepositoryMemoria;
import br.com.biblioteca.repository.memoria.LeitorRepositoryMemoria;
import br.com.biblioteca.repository.memoria.LivroRepositoryMemoria;
import br.com.biblioteca.service.EmprestimoService;
import br.com.biblioteca.service.LeitorService;
import br.com.biblioteca.service.LivroService;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Usa os repositórios em memória: não há acesso a banco de dados. */
class EmprestimoServiceTest {
    private LivroService livros;
    private EmprestimoService emprestimos;

    @BeforeEach
    void prepararSistema() {
        livros = new LivroService(new LivroRepositoryMemoria());
        LeitorService leitores = new LeitorService(new LeitorRepositoryMemoria());
        Clock relogio = Clock.fixed(Instant.parse("2026-11-01T12:00:00Z"), ZoneOffset.UTC);
        emprestimos = new EmprestimoService(
                livros, leitores, new EmprestimoRepositoryMemoria(), relogio);

        leitores.cadastrar(new Leitor("A1", "Ana", new PoliticaAluno()));
        for (int i = 1; i <= 4; i++) {
            livros.cadastrar(new Livro("L" + i, "Livro " + i, "Autor", 1));
        }
    }

    @Test
    @DisplayName("CT05 - o empréstimo baixa um exemplar")
    void emprestimoBaixaExemplar() {
        emprestimos.emprestar("A1", "L1");
        assertEquals(0, livros.buscar("L1").getExemplaresDisponiveis());
    }

    @Test
    @DisplayName("CT06 - aluno não pode pegar o quarto livro")
    void limiteDoAluno() {
        emprestimos.emprestar("A1", "L1");
        emprestimos.emprestar("A1", "L2");
        emprestimos.emprestar("A1", "L3");
        assertThrows(RegraNegocioException.class, () -> emprestimos.emprestar("A1", "L4"));
    }
}
