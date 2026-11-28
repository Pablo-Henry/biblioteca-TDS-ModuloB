package br.com.biblioteca;

import br.com.biblioteca.exception.RegraNegocioException;
import br.com.biblioteca.model.Emprestimo;
import br.com.biblioteca.model.Leitor;
import br.com.biblioteca.model.Livro;
import br.com.biblioteca.politica.PoliticaAluno;
import br.com.biblioteca.politica.PoliticaProfessor;
import br.com.biblioteca.repository.memoria.EmprestimoRepositoryMemoria;
import br.com.biblioteca.repository.memoria.LeitorRepositoryMemoria;
import br.com.biblioteca.repository.memoria.LivroRepositoryMemoria;
import br.com.biblioteca.service.EmprestimoService;
import br.com.biblioteca.service.LeitorService;
import br.com.biblioteca.service.LivroService;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Monta as dependências e executa os testes das regras de negócio. */
public class Main {
    private static int total;
    private static int falhas;

    private final RelogioAjustavel relogio = new RelogioAjustavel(LocalDate.of(2026, 11, 1));
    private final LivroService livros = new LivroService(new LivroRepositoryMemoria());
    private final LeitorService leitores = new LeitorService(new LeitorRepositoryMemoria());
    private final EmprestimoService emprestimos = new EmprestimoService(
            livros, leitores, new EmprestimoRepositoryMemoria(), relogio);

    private Main() {
        for (int i = 1; i <= 6; i++) {
            livros.cadastrar(new Livro("L" + i, "Livro " + i, "Autor", i == 1 ? 1 : 2));
        }
        leitores.cadastrar(new Leitor("A1", "Ana", new PoliticaAluno()));
        leitores.cadastrar(new Leitor("P1", "Paulo", new PoliticaProfessor()));
    }

    public static void main(String[] args) {
        // Cada teste usa um sistema novo, sem depender dos anteriores.
        new Main().testarCadastros();
        new Main().testarEmprestimoEPrazo();
        new Main().testarDisponibilidadeEDuplicidade();
        new Main().testarLimites();
        new Main().testarAtrasoEMulta();

        System.out.printf("%n%d verificações, %d falhas%n", total, falhas);
        if (falhas > 0) {
            System.exit(1);
        }
    }

    private void testarCadastros() {
        secao("Cadastros (RF01 a RF04)");
        verificarErro("ISBN duplicado é recusado",
                () -> livros.cadastrar(new Livro("L1", "Outro", "Autor", 1)));
        verificarErro("matrícula duplicada é recusada",
                () -> leitores.cadastrar(new Leitor("A1", "Outra", new PoliticaAluno())));
        verificarErro("título vazio é recusado", () -> new Livro("X", " ", "Autor", 1));
        verificarErro("livro sem exemplar é recusado", () -> new Livro("X", "T", "Autor", 0));
        verificar("pesquisa por título", livros.pesquisarPorTitulo("livro 3").size() == 1);
        verificar("lista de leitores", leitores.listar().size() == 2);
    }

    private void testarEmprestimoEPrazo() {
        secao("Empréstimo, prazo e devolução (RF05, RF06, RN06 e RN09)");
        Emprestimo aluno = emprestimos.emprestar("A1", "L2");
        Emprestimo professor = emprestimos.emprestar("P1", "L2");
        verificar("aluno tem 7 dias", aluno.getDataPrevista().equals(LocalDate.of(2026, 11, 8)));
        verificar("professor tem 14 dias",
                professor.getDataPrevista().equals(LocalDate.of(2026, 11, 15)));
        verificar("estoque é baixado", livros.buscar("L2").getExemplaresDisponiveis() == 0);
        verificarValor("devolução no prazo não gera multa", "0", emprestimos.devolver("A1", "L2"));
        verificar("estoque é reposto", livros.buscar("L2").getExemplaresDisponiveis() == 1);
        verificarErro("não devolve duas vezes", () -> emprestimos.devolver("A1", "L2"));
    }

    private void testarDisponibilidadeEDuplicidade() {
        secao("Disponibilidade e duplicidade (RN03 e RN04)");
        emprestimos.emprestar("A1", "L1");
        verificarErro("sem exemplar disponível", () -> emprestimos.emprestar("P1", "L1"));
        emprestimos.emprestar("A1", "L2");
        verificarErro("mesmo livro duas vezes", () -> emprestimos.emprestar("A1", "L2"));
        verificarErro("leitor inexistente", () -> emprestimos.emprestar("Z9", "L3"));
        verificarErro("livro inexistente", () -> emprestimos.emprestar("A1", "Z9"));
    }

    private void testarLimites() {
        secao("Limites por tipo de leitor (RN05)");
        for (int i = 2; i <= 4; i++) {
            emprestimos.emprestar("A1", "L" + i);
        }
        verificarErro("aluno não passa de 3", () -> emprestimos.emprestar("A1", "L5"));
        for (int i = 2; i <= 6; i++) {
            emprestimos.emprestar("P1", "L" + i);
        }
        verificarErro("professor não passa de 5", () -> emprestimos.emprestar("P1", "L1"));
        verificar("8 empréstimos em aberto", emprestimos.listarAbertos().size() == 8);
    }

    private void testarAtrasoEMulta() {
        secao("Atraso e multa (RF06 a RF08)");
        emprestimos.emprestar("A1", "L2");
        emprestimos.emprestar("P1", "L3");
        relogio.avancarDias(7);
        verificar("no dia previsto não há atraso", emprestimos.listarAtrasados().isEmpty());
        relogio.avancarDias(10);
        verificar("dois empréstimos atrasados", emprestimos.listarAtrasados().size() == 2);
        verificarErro("leitor em atraso não pega outro livro",
                () -> emprestimos.emprestar("A1", "L4"));
        verificarValor("aluno: 10 dias x R$ 1,00", "10.00", emprestimos.devolver("A1", "L2"));
        verificarValor("professor: 3 dias x R$ 0,50", "1.50", emprestimos.devolver("P1", "L3"));
        verificar("após devolver, volta a emprestar",
                emprestimos.emprestar("A1", "L4").estaAberto());
    }

    private static void secao(String nome) {
        System.out.println("\n== " + nome + " ==");
    }

    private static void verificar(String descricao, boolean condicao) {
        total++;
        if (!condicao) {
            falhas++;
        }
        System.out.println((condicao ? "[OK]    " : "[FALHA] ") + descricao);
    }

    private static void verificarValor(String descricao, String esperado, BigDecimal obtido) {
        verificar(descricao, new BigDecimal(esperado).compareTo(obtido) == 0);
    }

    private static void verificarErro(String descricao, Runnable acao) {
        try {
            acao.run();
            verificar(descricao, false);
        } catch (RegraNegocioException e) {
            verificar(descricao, true);
        }
    }
}
