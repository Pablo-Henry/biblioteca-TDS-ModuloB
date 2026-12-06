/* ============================================================================
   dados.js - Biblioteca.Dados
   Camada de armazenamento (localStorage com try/catch e fallback em memória)
   + seed de demonstração + "relógio ajustável" (equivale ao RelogioAjustavel
   do back-end Java). Carregue ANTES de ui.js e dos scripts de página, e
   depois de regras.js (as operações compostas usam Biblioteca.Regras).

   ENTIDADES (datas ISO 'AAAA-MM-DD')
     livro       { isbn, titulo, autor, total, disponiveis }
     leitor      { matricula, nome, tipo: 'ALUNO' | 'PROFESSOR' }
     emprestimo  { matricula, isbn, dataEmprestimo, dataPrevista, dataDevolucao | null }

   API (todas as listas retornadas são CÓPIAS; altere e use salvar...)
     listarLivros() / listarLeitores() / listarEmprestimos()
     salvarLivros(lista) / salvarLeitores(lista) / salvarEmprestimos(lista)
     buscarLivro(isbn) / buscarLeitor(matricula)      -> entidade ou null
     contexto()          -> { livros, leitores, emprestimos, hoje } (entrada das funções de Regras)
     cadastrarLivro({isbn,titulo,autor,total})   -> { ok, erros, livro }   (valida, grava com disponiveis=total)
     cadastrarLeitor({matricula,nome,tipo})      -> { ok, erros, leitor }
     registrarEmprestimo(matricula, isbn)        -> { ok, erros, emprestimo, livro }
     registrarDevolucao(matricula, isbn)         -> { ok, erros, emprestimo, livro, multa, multaCentavos, diasAtraso }
     hoje()              -> data simulada (ISO) ou a data real se não houver ajuste
     definirHoje(iso)    -> fixa a data de demonstração; definirHoje(null) volta à data real
     hojeAjustado()      -> true se há data simulada
     redefinir()         -> apaga tudo e recria o seed (e a data real)
     persistente()       -> false se caiu no fallback em memória (localStorage indisponível)
   EVENTO: após qualquer gravação, document dispara 'biblioteca:dados' (detail: { tipo }),
           útil para repintar contadores/tabelas.
   CHAVES no storage: biblioteca.livros, biblioteca.leitores, biblioteca.emprestimos, biblioteca.hoje
   SEED: 8 livros; leitores A1 Ana (aluno), P1 Paulo (professor), A2 Bruno (aluno, com atraso),
         A3 Carla (aluno, sem empréstimos). Datas do seed são relativas à data real da primeira carga.
   ========================================================================== */
(function () {
  'use strict';

  var raiz = (typeof window !== 'undefined' ? window : globalThis);
  raiz.Biblioteca = raiz.Biblioteca || {};

  var CHAVES = {
    livros: 'biblioteca.livros',
    leitores: 'biblioteca.leitores',
    emprestimos: 'biblioteca.emprestimos',
    hoje: 'biblioteca.hoje'
  };

  /* ---------- armazenamento com fallback ---------- */

  var memoria = {};
  var usandoMemoria = false;

  function lerBruto(chave) {
    try {
      var v = raiz.localStorage.getItem(chave);
      return v;
    } catch (e) {
      usandoMemoria = true;
      return Object.prototype.hasOwnProperty.call(memoria, chave) ? memoria[chave] : null;
    }
  }

  function gravarBruto(chave, valor) {
    try {
      raiz.localStorage.setItem(chave, valor);
    } catch (e) {
      usandoMemoria = true;
      memoria[chave] = valor;
    }
  }

  function removerBruto(chave) {
    try { raiz.localStorage.removeItem(chave); } catch (e) { usandoMemoria = true; }
    delete memoria[chave];
  }

  function lerJSON(chave) {
    var bruto = lerBruto(chave);
    if (bruto == null) { return null; }
    try { return JSON.parse(bruto); } catch (e) { return null; }
  }

  function avisar(tipo) {
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('biblioteca:dados', { detail: { tipo: tipo } }));
    }
  }

  /* ---------- relógio ---------- */

  function isoDeDate(d) {
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function dataReal() { return isoDeDate(new Date()); }

  function dataValida(iso) { return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso); }

  function hoje() {
    var ajuste = lerBruto(CHAVES.hoje);
    return dataValida(ajuste) ? ajuste : dataReal();
  }

  function hojeAjustado() { return dataValida(lerBruto(CHAVES.hoje)); }

  function definirHoje(iso) {
    if (iso == null || iso === '') {
      removerBruto(CHAVES.hoje);
    } else if (dataValida(iso)) {
      gravarBruto(CHAVES.hoje, iso);
    } else {
      throw new Error('Data inválida: use o formato AAAA-MM-DD.');
    }
    avisar('hoje');
  }

  /* ---------- seed ---------- */

  function somar(iso, n) { return raiz.Biblioteca.Regras.adicionarDias(iso, n); }

  function gerarSeed() {
    var h = dataReal();
    var livros = [
      { isbn: '9780132350884', titulo: 'Código Limpo', autor: 'Robert C. Martin', total: 3 },
      { isbn: '9780201633610', titulo: 'Padrões de Projeto', autor: 'Erich Gamma', total: 2 },
      { isbn: '9780135957059', titulo: 'O Programador Pragmático', autor: 'David Thomas', total: 1 },
      { isbn: '9780134757599', titulo: 'Refatoração', autor: 'Martin Fowler', total: 2 },
      { isbn: '9780262046305', titulo: 'Algoritmos: Teoria e Prática', autor: 'Thomas H. Cormen', total: 1 },
      { isbn: '9788535911664', titulo: 'Dom Casmurro', autor: 'Machado de Assis', total: 3 },
      { isbn: '9788532529275', titulo: 'A Hora da Estrela', autor: 'Clarice Lispector', total: 2 },
      { isbn: '9788520924907', titulo: 'Grande Sertão: Veredas', autor: 'João Guimarães Rosa', total: 1 }
    ];
    var leitores = [
      { matricula: 'A1', nome: 'Ana Souza', tipo: 'ALUNO' },
      { matricula: 'P1', nome: 'Paulo Menezes', tipo: 'PROFESSOR' },
      { matricula: 'A2', nome: 'Bruno Lima', tipo: 'ALUNO' },
      { matricula: 'A3', nome: 'Carla Duarte', tipo: 'ALUNO' }
    ];
    function emp(m, isbn, diasAtras, prazo) {
      var saida = somar(h, -diasAtras);
      return { matricula: m, isbn: isbn, dataEmprestimo: saida, dataPrevista: somar(saida, prazo), dataDevolucao: null };
    }
    var emprestimos = [
      emp('A1', '9780132350884', 2, 7),            // Ana, no prazo
      emp('P1', '9788535911664', 5, 14),           // Paulo, no prazo
      emp('A2', '9780201633610', 12, 7),           // Bruno, 5 dias de atraso
      emp('A2', '9780135957059', 9, 7)             // Bruno, 2 dias de atraso (livro único: 0 disponível)
    ];
    livros.forEach(function (l) {
      var abertos = emprestimos.filter(function (e) { return e.isbn === l.isbn; }).length;
      l.disponiveis = l.total - abertos;
    });
    return { livros: livros, leitores: leitores, emprestimos: emprestimos };
  }

  function garantirSeed() {
    if (lerJSON(CHAVES.livros) === null && lerJSON(CHAVES.leitores) === null && lerJSON(CHAVES.emprestimos) === null) {
      var s = gerarSeed();
      gravarBruto(CHAVES.livros, JSON.stringify(s.livros));
      gravarBruto(CHAVES.leitores, JSON.stringify(s.leitores));
      gravarBruto(CHAVES.emprestimos, JSON.stringify(s.emprestimos));
    }
  }

  function redefinir() {
    removerBruto(CHAVES.hoje);
    var s = gerarSeed();
    gravarBruto(CHAVES.livros, JSON.stringify(s.livros));
    gravarBruto(CHAVES.leitores, JSON.stringify(s.leitores));
    gravarBruto(CHAVES.emprestimos, JSON.stringify(s.emprestimos));
    avisar('redefinir');
  }

  /* ---------- listas ---------- */

  function listar(chave) {
    garantirSeed();
    var v = lerJSON(chave);
    return Array.isArray(v) ? v : [];
  }

  function salvar(chave, lista, tipo) {
    gravarBruto(chave, JSON.stringify(lista));
    avisar(tipo);
  }

  function listarLivros() { return listar(CHAVES.livros); }
  function listarLeitores() { return listar(CHAVES.leitores); }
  function listarEmprestimos() { return listar(CHAVES.emprestimos); }
  function salvarLivros(l) { salvar(CHAVES.livros, l, 'livros'); }
  function salvarLeitores(l) { salvar(CHAVES.leitores, l, 'leitores'); }
  function salvarEmprestimos(l) { salvar(CHAVES.emprestimos, l, 'emprestimos'); }

  function buscarLivro(isbn) {
    var alvo = String(isbn).trim();
    return listarLivros().filter(function (l) { return l.isbn === alvo; })[0] || null;
  }

  function buscarLeitor(matricula) {
    var alvo = String(matricula).trim().toUpperCase();
    return listarLeitores().filter(function (l) { return String(l.matricula).toUpperCase() === alvo; })[0] || null;
  }

  function contexto() {
    return { livros: listarLivros(), leitores: listarLeitores(), emprestimos: listarEmprestimos(), hoje: hoje() };
  }

  /* ---------- operações compostas (validam com Regras e persistem) ---------- */

  function cadastrarLivro(dados) {
    var livros = listarLivros();
    var v = raiz.Biblioteca.Regras.validarLivro(dados, livros);
    if (!v.ok) { return { ok: false, erros: v.erros, livro: null }; }
    var total = Number(dados.total);
    var livro = {
      isbn: String(dados.isbn).trim(),
      titulo: String(dados.titulo).trim(),
      autor: String(dados.autor).trim(),
      total: total,
      disponiveis: total
    };
    livros.push(livro);
    salvarLivros(livros);
    return { ok: true, erros: [], livro: livro };
  }

  function cadastrarLeitor(dados) {
    var leitores = listarLeitores();
    var v = raiz.Biblioteca.Regras.validarLeitor(dados, leitores);
    if (!v.ok) { return { ok: false, erros: v.erros, leitor: null }; }
    var leitor = {
      matricula: String(dados.matricula).trim().toUpperCase(),
      nome: String(dados.nome).trim(),
      tipo: dados.tipo
    };
    leitores.push(leitor);
    salvarLeitores(leitores);
    return { ok: true, erros: [], leitor: leitor };
  }

  function registrarEmprestimo(matricula, isbn) {
    var ctx = contexto();
    var r = raiz.Biblioteca.Regras.emprestar({ matricula: matricula, isbn: isbn }, ctx);
    if (!r.ok) { return r; }
    ctx.emprestimos.push(r.emprestimo);
    ctx.livros = ctx.livros.map(function (l) { return l.isbn === r.livro.isbn ? r.livro : l; });
    gravarBruto(CHAVES.emprestimos, JSON.stringify(ctx.emprestimos));
    gravarBruto(CHAVES.livros, JSON.stringify(ctx.livros));
    avisar('emprestimos');
    return r;
  }

  function registrarDevolucao(matricula, isbn) {
    var ctx = contexto();
    var r = raiz.Biblioteca.Regras.devolver({ matricula: matricula, isbn: isbn }, ctx);
    if (!r.ok) { return r; }
    ctx.emprestimos = ctx.emprestimos.map(function (e) {
      var igual = e.dataDevolucao == null && e.isbn === r.emprestimo.isbn &&
        String(e.matricula).toUpperCase() === String(r.emprestimo.matricula).toUpperCase();
      return igual ? r.emprestimo : e;
    });
    ctx.livros = ctx.livros.map(function (l) { return l.isbn === r.livro.isbn ? r.livro : l; });
    gravarBruto(CHAVES.emprestimos, JSON.stringify(ctx.emprestimos));
    gravarBruto(CHAVES.livros, JSON.stringify(ctx.livros));
    avisar('emprestimos');
    return r;
  }

  raiz.Biblioteca.Dados = {
    listarLivros: listarLivros,
    listarLeitores: listarLeitores,
    listarEmprestimos: listarEmprestimos,
    salvarLivros: salvarLivros,
    salvarLeitores: salvarLeitores,
    salvarEmprestimos: salvarEmprestimos,
    buscarLivro: buscarLivro,
    buscarLeitor: buscarLeitor,
    contexto: contexto,
    cadastrarLivro: cadastrarLivro,
    cadastrarLeitor: cadastrarLeitor,
    registrarEmprestimo: registrarEmprestimo,
    registrarDevolucao: registrarDevolucao,
    hoje: hoje,
    definirHoje: definirHoje,
    hojeAjustado: hojeAjustado,
    redefinir: redefinir,
    persistente: function () { return !usandoMemoria; }
  };
})();
