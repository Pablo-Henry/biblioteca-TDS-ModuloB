package br.com.biblioteca.prototipo;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/** Protótipo inicial, escrito para validar as regras. Contém code smells de propósito conhecido. */
public class BibliotecaPrototipo {
    // livro: {isbn, titulo, autor, total, disponiveis}
    static List<String[]> l = new ArrayList<>();
    // leitor: {matricula, nome, tipo}
    static List<String[]> u = new ArrayList<>();
    // emprestimo: {matricula, isbn, data, prevista, devolucao}
    static List<String[]> e = new ArrayList<>();

    static void emprestar(String m, String i, LocalDate d) {
        String[] us = null;
        for (String[] x : u) if (x[0].equals(m)) us = x;
        if (us == null) { System.out.println("Leitor não encontrado"); return; }
        String[] li = null;
        for (String[] x : l) if (x[0].equals(i)) li = x;
        if (li == null) { System.out.println("Livro não encontrado"); return; }
        if (Integer.parseInt(li[4]) == 0) { System.out.println("Sem exemplares"); return; }
        int c = 0;
        for (String[] x : e) {
            if (x[0].equals(m) && x[4] == null) {
                c++;
                if (d.isAfter(LocalDate.parse(x[3]))) { System.out.println("Leitor com atraso"); return; }
                if (x[1].equals(i)) { System.out.println("Livro já emprestado ao leitor"); return; }
            }
        }
        if (us[2].equals("ALUNO") && c >= 3) { System.out.println("Limite atingido"); return; }
        if (us[2].equals("PROFESSOR") && c >= 5) { System.out.println("Limite atingido"); return; }
        LocalDate p = d;
        if (us[2].equals("ALUNO")) p = d.plusDays(7);
        if (us[2].equals("PROFESSOR")) p = d.plusDays(14);
        e.add(new String[]{m, i, d.toString(), p.toString(), null});
        li[4] = String.valueOf(Integer.parseInt(li[4]) - 1);
        System.out.println("Emprestado até " + p);
    }

    static void devolver(String m, String i, LocalDate d) {
        for (String[] x : e) {
            if (x[0].equals(m) && x[1].equals(i) && x[4] == null) {
                x[4] = d.toString();
                for (String[] y : l) if (y[0].equals(i)) y[4] = String.valueOf(Integer.parseInt(y[4]) + 1);
                long a = ChronoUnit.DAYS.between(LocalDate.parse(x[3]), d);
                double multa = 0;
                for (String[] y : u) {
                    if (y[0].equals(m) && a > 0) {
                        if (y[2].equals("ALUNO")) multa = a * 1.0;
                        if (y[2].equals("PROFESSOR")) multa = a * 0.5;
                    }
                }
                System.out.println("Devolvido. Multa: " + multa);
                return;
            }
        }
        System.out.println("Empréstimo não encontrado");
    }

    public static void main(String[] args) {
        l.add(new String[]{"111", "Código Limpo", "Robert Martin", "1", "1"});
        u.add(new String[]{"A1", "Ana", "ALUNO"});
        emprestar("A1", "111", LocalDate.of(2026, 11, 1));
        devolver("A1", "111", LocalDate.of(2026, 11, 11));
    }
}
