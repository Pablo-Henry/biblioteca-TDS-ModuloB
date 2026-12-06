/* ============================================================================
   regras.js - Biblioteca.Regras
   Regras de negócio do sistema de biblioteca escolar. Espelha o núcleo Java
   (políticas por tipo de leitor, prazo, limite, multa). Funções PURAS: não
   leem localStorage nem DOM; recebem tudo por parâmetro. Funciona no navegador
   (script clássico) e no Node (`node javascript/regras.js` roda o autoteste).

   DADOS (formatos)
     livro       { isbn, titulo, autor, total, disponiveis }
     leitor      { matricula, nome, tipo: 'ALUNO' | 'PROFESSOR' }
     emprestimo  { matricula, isbn, dataEmprestimo, dataPrevista, dataDevolucao | null }
     Datas sempre ISO 'AAAA-MM-DD' (strings). dataDevolucao null = em aberto.
     Contexto (ctx) das validações: { livros:[], leitores:[], emprestimos:[], hoje:'AAAA-MM-DD' }

   RESULTADO DE VALIDAÇÃO
     { ok: boolean, erros: [ { campo, mensagem } ] }
     `campo` = 'isbn' | 'titulo' | 'autor' | 'total' | 'matricula' | 'nome' | 'tipo'.
     Use Biblioteca.UI.mostrarErros(form, erros) para exibir no formulário.

   API
     POLITICAS                      { ALUNO:{prazo:7,limite:3,multaDia:1.00}, PROFESSOR:{prazo:14,limite:5,multaDia:0.50} }
     normalizar(texto)              minúsculas sem acentos (busca)
     adicionarDias(iso, n)          -> iso
     diferencaDias(isoA, isoB)      -> inteiro (A - B, em dias)
     calcularDataPrevista(tipo, dataEmprestimo)           -> iso
     diasAtraso(emprestimo, hoje)   -> inteiro >= 0 (usa dataDevolucao se houver, senão hoje)
     calcularMultaCentavos(emprestimo, hoje, tipo)        -> inteiro (centavos)
     calcularMulta(emprestimo, hoje, tipo)                -> número em reais (centavos/100)
     estaAtrasado(emprestimo, hoje) true se em aberto e hoje > dataPrevista
     emprestimosAbertos(emprestimos, matricula?)          -> lista de empréstimos sem devolução
     validarLivro(dados, livros)                          -> resultado
     validarLeitor(dados, leitores)                       -> resultado
     validarEmprestimo({matricula,isbn}, ctx)             -> resultado
     emprestar({matricula,isbn}, ctx)  -> { ok, erros, emprestimo, livro }  (livro com disponiveis-1; NÃO persiste)
     devolver({matricula,isbn}, ctx)   -> { ok, erros, emprestimo, livro, multa, multaCentavos, diasAtraso }
                                          (emprestimo com dataDevolucao=hoje; livro com disponiveis+1; NÃO persiste)
     formatarMoeda(numero)          -> 'R$ 1,50'
     formatarData(iso)              -> '06/12/2026'
     autoteste()                    -> lista de falhas (vazia = tudo certo)
   Para persistir use Biblioteca.Dados.registrarEmprestimo / registrarDevolucao.
   ========================================================================== */
(function () {
  'use strict';

  var raiz = (typeof window !== 'undefined' ? window : globalThis);
  raiz.Biblioteca = raiz.Biblioteca || {};

  var POLITICAS = {
    ALUNO: { prazo: 7, limite: 3, multaDia: 1.00 },
    PROFESSOR: { prazo: 14, limite: 5, multaDia: 0.50 }
  };

  var NOME_TIPO = { ALUNO: 'aluno', PROFESSOR: 'professor' };

  /* ---------- texto e datas ---------- */

  function normalizar(texto) {
    return String(texto == null ? '' : texto)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim();
  }

  function paraUTC(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!m) { throw new Error('Data inválida: ' + iso); }
    return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  }

  function deUTC(ms) {
    var d = new Date(ms);
    var mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    var dd = String(d.getUTCDate()).padStart(2, '0');
    return d.getUTCFullYear() + '-' + mm + '-' + dd;
  }

  function adicionarDias(iso, n) { return deUTC(paraUTC(iso) + n * 86400000); }

  function diferencaDias(a, b) { return Math.round((paraUTC(a) - paraUTC(b)) / 86400000); }

  function ehTipo(tipo) { return tipo === 'ALUNO' || tipo === 'PROFESSOR'; }

  function mesmaMatricula(a, b) {
    return String(a).trim().toUpperCase() === String(b).trim().toUpperCase();
  }

  function mesmoIsbn(a, b) { return String(a).trim() === String(b).trim(); }

  /* ---------- prazo, atraso, multa ---------- */

  function calcularDataPrevista(tipo, dataEmprestimo) {
    if (!ehTipo(tipo)) { throw new Error('Tipo de leitor inválido: ' + tipo); }
    return adicionarDias(dataEmprestimo, POLITICAS[tipo].prazo);
  }

  function diasAtraso(emp, hoje) {
    var fim = emp.dataDevolucao ? emp.dataDevolucao : hoje;
    return Math.max(0, diferencaDias(fim, emp.dataPrevista));
  }

  function calcularMultaCentavos(emp, hoje, tipo) {
    if (!ehTipo(tipo)) { throw new Error('Tipo de leitor inválido: ' + tipo); }
    var centavosDia = Math.round(POLITICAS[tipo].multaDia * 100);
    return diasAtraso(emp, hoje) * centavosDia;
  }

  function calcularMulta(emp, hoje, tipo) {
    return calcularMultaCentavos(emp, hoje, tipo) / 100;
  }

  function estaAtrasado(emp, hoje) {
    return !emp.dataDevolucao && diferencaDias(hoje, emp.dataPrevista) > 0;
  }

  function emprestimosAbertos(emprestimos, matricula) {
    return emprestimos.filter(function (e) {
      return !e.dataDevolucao && (matricula == null || mesmaMatricula(e.matricula, matricula));
    });
  }

  /* ---------- validações ---------- */

  function resultado(erros) { return { ok: erros.length === 0, erros: erros }; }

  function vazio(v) { return v == null || String(v).trim() === ''; }

  function validarLivro(dados, livros) {
    var erros = [];
    dados = dados || {};
    if (vazio(dados.isbn)) {
      erros.push({ campo: 'isbn', mensagem: 'Informe o ISBN do livro.' });
    } else if ((livros || []).some(function (l) { return mesmoIsbn(l.isbn, dados.isbn); })) {
      erros.push({ campo: 'isbn', mensagem: 'O ISBN ' + String(dados.isbn).trim() + ' já está cadastrado. Use outro ISBN ou aumente os exemplares do livro existente.' });
    }
    if (vazio(dados.titulo)) { erros.push({ campo: 'titulo', mensagem: 'Informe o título do livro.' }); }
    if (vazio(dados.autor)) { erros.push({ campo: 'autor', mensagem: 'Informe o autor do livro.' }); }
    var total = vazio(dados.total) ? NaN : Number(dados.total);
    if (!Number.isInteger(total) || total < 1) {
      erros.push({ campo: 'total', mensagem: 'Informe um número inteiro de exemplares, a partir de 1.' });
    }
    return resultado(erros);
  }

  function validarLeitor(dados, leitores) {
    var erros = [];
    dados = dados || {};
    if (vazio(dados.matricula)) {
      erros.push({ campo: 'matricula', mensagem: 'Informe a matrícula do leitor.' });
    } else if ((leitores || []).some(function (l) { return mesmaMatricula(l.matricula, dados.matricula); })) {
      erros.push({ campo: 'matricula', mensagem: 'A matrícula ' + String(dados.matricula).trim() + ' já está cadastrada. Use outra matrícula.' });
    }
    if (vazio(dados.nome)) { erros.push({ campo: 'nome', mensagem: 'Informe o nome do leitor.' }); }
    if (!ehTipo(dados.tipo)) { erros.push({ campo: 'tipo', mensagem: 'Escolha o tipo do leitor: aluno ou professor.' }); }
    return resultado(erros);
  }

  function achar(lista, campo, valor, comparador) {
    for (var i = 0; i < lista.length; i++) {
      if (comparador(lista[i][campo], valor)) { return lista[i]; }
    }
    return null;
  }

  function validarEmprestimo(dados, ctx) {
    var erros = [];
    dados = dados || {};
    var leitor = vazio(dados.matricula) ? null : achar(ctx.leitores, 'matricula', dados.matricula, mesmaMatricula);
    var livro = vazio(dados.isbn) ? null : achar(ctx.livros, 'isbn', dados.isbn, mesmoIsbn);

    if (vazio(dados.matricula)) {
      erros.push({ campo: 'matricula', mensagem: 'Informe a matrícula do leitor.' });
    } else if (!leitor) {
      erros.push({ campo: 'matricula', mensagem: 'Não existe leitor com a matrícula ' + String(dados.matricula).trim() + '. Confira o número ou cadastre o leitor.' });
    }
    if (vazio(dados.isbn)) {
      erros.push({ campo: 'isbn', mensagem: 'Escolha o livro que será emprestado.' });
    } else if (!livro) {
      erros.push({ campo: 'isbn', mensagem: 'Não existe livro com o ISBN ' + String(dados.isbn).trim() + '. Escolha um título do catálogo.' });
    }
    if (livro && livro.disponiveis < 1) {
      erros.push({ campo: 'isbn', mensagem: '"' + livro.titulo + '" não tem exemplar disponível no momento. Escolha outro livro ou aguarde uma devolução.' });
    }
    if (leitor) {
      var abertos = emprestimosAbertos(ctx.emprestimos, leitor.matricula);
      var atrasados = abertos.filter(function (e) { return estaAtrasado(e, ctx.hoje); });
      if (atrasados.length > 0) {
        erros.push({ campo: 'matricula', mensagem: leitor.nome + ' tem ' + atrasados.length + (atrasados.length === 1 ? ' empréstimo atrasado' : ' empréstimos atrasados') + '. Registre a devolução antes de um novo empréstimo.' });
      }
      if (livro && abertos.some(function (e) { return mesmoIsbn(e.isbn, livro.isbn); })) {
        erros.push({ campo: 'isbn', mensagem: leitor.nome + ' já está com "' + livro.titulo + '". Um leitor não pode pegar o mesmo livro duas vezes em aberto.' });
      }
      if (ehTipo(leitor.tipo)) {
        var limite = POLITICAS[leitor.tipo].limite;
        if (abertos.length >= limite) {
          erros.push({ campo: 'matricula', mensagem: 'O limite de ' + limite + ' livros para ' + NOME_TIPO[leitor.tipo] + ' foi atingido. Registre uma devolução antes de emprestar de novo.' });
        }
      }
    }
    return resultado(erros);
  }

  function copiar(o) { return JSON.parse(JSON.stringify(o)); }

  function emprestar(dados, ctx) {
    var v = validarEmprestimo(dados, ctx);
    if (!v.ok) { return { ok: false, erros: v.erros, emprestimo: null, livro: null }; }
    var leitor = achar(ctx.leitores, 'matricula', dados.matricula, mesmaMatricula);
    var livro = copiar(achar(ctx.livros, 'isbn', dados.isbn, mesmoIsbn));
    livro.disponiveis -= 1;
    var emprestimo = {
      matricula: leitor.matricula,
      isbn: livro.isbn,
      dataEmprestimo: ctx.hoje,
      dataPrevista: calcularDataPrevista(leitor.tipo, ctx.hoje),
      dataDevolucao: null
    };
    return { ok: true, erros: [], emprestimo: emprestimo, livro: livro };
  }

  function devolver(dados, ctx) {
    var falha = function (campo, mensagem) {
      return { ok: false, erros: [{ campo: campo, mensagem: mensagem }], emprestimo: null, livro: null, multa: 0, multaCentavos: 0, diasAtraso: 0 };
    };
    var leitor = vazio(dados && dados.matricula) ? null : achar(ctx.leitores, 'matricula', dados.matricula, mesmaMatricula);
    if (!leitor) { return falha('matricula', 'Não existe leitor com essa matrícula. Confira o número informado.'); }
    var aberto = emprestimosAbertos(ctx.emprestimos, leitor.matricula).filter(function (e) { return mesmoIsbn(e.isbn, dados.isbn); })[0];
    if (!aberto) { return falha('isbn', leitor.nome + ' não tem empréstimo em aberto desse livro.'); }
    if (ctx.hoje < aberto.dataEmprestimo) { return falha('isbn', 'Devolução anterior à data do empréstimo.'); }
    var livro = copiar(achar(ctx.livros, 'isbn', aberto.isbn, mesmoIsbn));
    livro.disponiveis = Math.min(livro.total, livro.disponiveis + 1);
    var emprestimo = copiar(aberto);
    emprestimo.dataDevolucao = ctx.hoje;
    var centavos = calcularMultaCentavos(emprestimo, ctx.hoje, leitor.tipo);
    return {
      ok: true, erros: [], emprestimo: emprestimo, livro: livro,
      multa: centavos / 100, multaCentavos: centavos, diasAtraso: diasAtraso(emprestimo, ctx.hoje)
    };
  }

  /* ---------- formatadores ---------- */

  function formatarMoeda(valor) {
    var n = Number(valor) || 0;
    try {
      return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');
    } catch (e) {
      return 'R$ ' + n.toFixed(2).replace('.', ',');
    }
  }

  function formatarData(iso) {
    if (!iso) { return ''; }
    var p = String(iso).split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  /* ---------- autoteste ---------- */

  function autoteste() {
    var falhas = [];
    function igual(nome, obtido, esperado) {
      if (obtido !== esperado) { falhas.push(nome + ': esperado ' + esperado + ', obtido ' + obtido); }
    }
    function emp(m, i, prev, dev) {
      return { matricula: m, isbn: i, dataEmprestimo: '2026-01-01', dataPrevista: prev, dataDevolucao: dev || null };
    }

    // datas
    igual('prazo aluno', calcularDataPrevista('ALUNO', '2026-12-06'), '2026-12-13');
    igual('prazo professor', calcularDataPrevista('PROFESSOR', '2026-12-06'), '2026-12-20');
    igual('virada de ano', calcularDataPrevista('PROFESSOR', '2026-12-28'), '2027-01-11');
    igual('ano bissexto', adicionarDias('2028-02-27', 2), '2028-02-29');
    igual('formatarData', formatarData('2026-12-06'), '06/12/2026');

    // multa
    igual('aluno 3 dias = R$3,00', calcularMulta(emp('A1', 'x', '2026-12-10'), '2026-12-13', 'ALUNO'), 3);
    igual('professor 3 dias = R$1,50', calcularMulta(emp('P1', 'x', '2026-12-10'), '2026-12-13', 'PROFESSOR'), 1.5);
    igual('no prazo = 0', calcularMulta(emp('A1', 'x', '2026-12-10'), '2026-12-09', 'ALUNO'), 0);
    igual('no último dia = 0', calcularMulta(emp('A1', 'x', '2026-12-10'), '2026-12-10', 'ALUNO'), 0);
    igual('professor 7 dias = 3,50', calcularMultaCentavos(emp('P1', 'x', '2026-12-10'), '2026-12-17', 'PROFESSOR'), 350);
    igual('devolvido: usa data de devolução', calcularMulta(emp('A1', 'x', '2026-12-10', '2026-12-12'), '2027-03-01', 'ALUNO'), 2);
    igual('sem erro de ponto flutuante', calcularMultaCentavos(emp('P1', 'x', '2026-12-01'), '2026-12-04', 'PROFESSOR'), 150);
    igual('atrasado', estaAtrasado(emp('A1', 'x', '2026-12-10'), '2026-12-11'), true);
    igual('não atrasado no prazo', estaAtrasado(emp('A1', 'x', '2026-12-10'), '2026-12-10'), false);
    igual('devolvido não é atrasado', estaAtrasado(emp('A1', 'x', '2026-12-10', '2026-12-12'), '2026-12-20'), false);
    igual('moeda', formatarMoeda(1.5), 'R$ 1,50');

    // livro / leitor
    var livros = [
      { isbn: '111', titulo: 'Livro A', autor: 'Autora A', total: 2, disponiveis: 2 },
      { isbn: '222', titulo: 'Livro B', autor: 'Autor B', total: 1, disponiveis: 0 },
      { isbn: '333', titulo: 'Livro C', autor: 'Autor C', total: 3, disponiveis: 3 },
      { isbn: '444', titulo: 'Livro D', autor: 'Autor D', total: 3, disponiveis: 3 },
      { isbn: '555', titulo: 'Livro E', autor: 'Autor E', total: 3, disponiveis: 3 },
      { isbn: '666', titulo: 'Livro F', autor: 'Autor F', total: 3, disponiveis: 3 }
    ];
    var leitores = [
      { matricula: 'A1', nome: 'Ana', tipo: 'ALUNO' },
      { matricula: 'P1', nome: 'Paulo', tipo: 'PROFESSOR' },
      { matricula: 'A2', nome: 'Bruno', tipo: 'ALUNO' }
    ];
    igual('livro válido', validarLivro({ isbn: '999', titulo: 'T', autor: 'A', total: '2' }, livros).ok, true);
    igual('livro isbn duplicado', validarLivro({ isbn: '111', titulo: 'T', autor: 'A', total: 1 }, livros).ok, false);
    igual('livro campos vazios', validarLivro({}, livros).erros.length, 4);
    igual('livro total 0', validarLivro({ isbn: '9', titulo: 'T', autor: 'A', total: 0 }, livros).ok, false);
    igual('livro total decimal', validarLivro({ isbn: '9', titulo: 'T', autor: 'A', total: 1.5 }, livros).ok, false);
    igual('leitor válido', validarLeitor({ matricula: 'A9', nome: 'Z', tipo: 'ALUNO' }, leitores).ok, true);
    igual('leitor matrícula duplicada', validarLeitor({ matricula: 'a1', nome: 'Z', tipo: 'ALUNO' }, leitores).ok, false);
    igual('leitor tipo inválido', validarLeitor({ matricula: 'A9', nome: 'Z', tipo: 'X' }, leitores).ok, false);

    // empréstimos
    var hoje = '2026-12-10';
    var ctx = { livros: livros, leitores: leitores, emprestimos: [], hoje: hoje };
    igual('empréstimo válido', validarEmprestimo({ matricula: 'A1', isbn: '111' }, ctx).ok, true);
    igual('leitor inexistente', validarEmprestimo({ matricula: 'ZZ', isbn: '111' }, ctx).ok, false);
    igual('livro inexistente', validarEmprestimo({ matricula: 'A1', isbn: '000' }, ctx).ok, false);
    igual('sem exemplar', validarEmprestimo({ matricula: 'A1', isbn: '222' }, ctx).ok, false);

    var r = emprestar({ matricula: 'A1', isbn: '111' }, ctx);
    igual('emprestar ok', r.ok, true);
    igual('emprestar data prevista aluno', r.emprestimo.dataPrevista, '2026-12-17');
    igual('emprestar baixa exemplar', r.livro.disponiveis, 1);
    var r2 = emprestar({ matricula: 'P1', isbn: '111' }, ctx);
    igual('emprestar professor 14 dias', r2.emprestimo.dataPrevista, '2026-12-24');

    var abertos = [emp('A1', '111', '2026-12-17')];
    ctx.emprestimos = abertos;
    igual('mesmo livro em aberto', validarEmprestimo({ matricula: 'A1', isbn: '111' }, ctx).ok, false);

    ctx.emprestimos = [emp('A1', '111', '2026-12-17'), emp('A1', '333', '2026-12-17'), emp('A1', '444', '2026-12-17')];
    igual('limite aluno (3)', validarEmprestimo({ matricula: 'A1', isbn: '555' }, ctx).ok, false);
    ctx.emprestimos = ctx.emprestimos.slice(0, 2);
    igual('aluno com 2 ainda pode', validarEmprestimo({ matricula: 'A1', isbn: '555' }, ctx).ok, true);

    ctx.emprestimos = ['111', '333', '444', '555'].map(function (i) { return emp('P1', i, '2026-12-17'); });
    igual('professor com 4 ainda pode', validarEmprestimo({ matricula: 'P1', isbn: '666' }, ctx).ok, true);
    ctx.emprestimos.push(emp('P1', '666', '2026-12-17'));
    igual('limite professor (5)', validarEmprestimo({ matricula: 'P1', isbn: '222' }, ctx).ok, false);

    ctx.emprestimos = [emp('A2', '333', '2026-12-05')];
    igual('leitor com atraso bloqueado', validarEmprestimo({ matricula: 'A2', isbn: '111' }, ctx).ok, false);
    ctx.emprestimos = [emp('A2', '333', '2026-12-10')];
    igual('vence hoje não bloqueia', validarEmprestimo({ matricula: 'A2', isbn: '111' }, ctx).ok, true);

    // devolução
    ctx.emprestimos = [emp('A2', '333', '2026-12-07')];
    ctx.livros[2].disponiveis = 2;
    var d = devolver({ matricula: 'A2', isbn: '333' }, ctx);
    igual('devolver ok', d.ok, true);
    igual('devolver multa aluno 3 dias', d.multa, 3);
    igual('devolver repõe exemplar', d.livro.disponiveis, 3);
    igual('devolver registra data', d.emprestimo.dataDevolucao, hoje);
    igual('devolver sem empréstimo', devolver({ matricula: 'A1', isbn: '333' }, ctx).ok, false);
    ctx.emprestimos = [emp('A2', '333', '2026-12-17')];
    ctx.emprestimos[0].dataEmprestimo = '2026-12-10';
    var ant = devolver({ matricula: 'A2', isbn: '333' }, { hoje: '2026-12-09', leitores: ctx.leitores, livros: ctx.livros, emprestimos: ctx.emprestimos });
    igual('devolução anterior ao empréstimo rejeitada', ant.ok, false);
    igual('devolução no mesmo dia do empréstimo ok', devolver({ matricula: 'A2', isbn: '333' }, { hoje: '2026-12-10', leitores: ctx.leitores, livros: ctx.livros, emprestimos: ctx.emprestimos }).ok, true);

    return falhas;
  }

  raiz.Biblioteca.Regras = {
    POLITICAS: POLITICAS,
    normalizar: normalizar,
    adicionarDias: adicionarDias,
    diferencaDias: diferencaDias,
    calcularDataPrevista: calcularDataPrevista,
    diasAtraso: diasAtraso,
    calcularMulta: calcularMulta,
    calcularMultaCentavos: calcularMultaCentavos,
    estaAtrasado: estaAtrasado,
    emprestimosAbertos: emprestimosAbertos,
    validarLivro: validarLivro,
    validarLeitor: validarLeitor,
    validarEmprestimo: validarEmprestimo,
    emprestar: emprestar,
    devolver: devolver,
    formatarMoeda: formatarMoeda,
    formatarData: formatarData,
    autoteste: autoteste
  };

  // Execução direta no Node: node javascript/regras.js
  if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
    var falhas = autoteste();
    if (falhas.length === 0) {
      console.log('Autoteste de regras: OK (todos os cenários passaram)');
    } else {
      console.log('Autoteste de regras: ' + falhas.length + ' falha(s)');
      falhas.forEach(function (f) { console.log(' - ' + f); });
      process.exitCode = 1;
    }
  }
})();
