/* ============================================================================
   atrasos.js - comportamento de html/atrasos.html
   - resumo: nº de atrasos, total de multas, leitor com mais dias de atraso
   - tabela de atrasados (dias e multa via Regras) e devolução direto na linha, com confirmação quando há multa
     (Dados.registrarDevolucao). Repinta quando os dados ou a data mudam.
   ========================================================================== */
(function () {
  'use strict';

  var B = window.Biblioteca;
  var R = B.Regras, D = B.Dados, UI = B.UI;
  var NOMES = { ALUNO: 'Aluno', PROFESSOR: 'Professor' };

  function $(id) { return document.getElementById(id); }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  function atrasados(ctx) {
    var out = [];
    R.emprestimosAbertos(ctx.emprestimos).forEach(function (e) {
      if (!R.estaAtrasado(e, ctx.hoje)) { return; }
      var leitor = ctx.leitores.filter(function (l) { return l.matricula.toUpperCase() === String(e.matricula).toUpperCase(); })[0];
      var livro = ctx.livros.filter(function (l) { return l.isbn === e.isbn; })[0];
      if (!leitor) { return; }
      out.push({
        e: e, leitor: leitor, titulo: livro ? livro.titulo : 'ISBN ' + e.isbn,
        dias: R.diasAtraso(e, ctx.hoje),
        centavos: R.calcularMultaCentavos(e, ctx.hoje, leitor.tipo)
      });
    });
    return out.sort(function (a, b) { return b.dias - a.dias || b.centavos - a.centavos; });
  }

  function maisAtrasado(lista) {
    var por = {};
    lista.forEach(function (a) {
      var k = a.leitor.matricula;
      por[k] = por[k] || { nome: a.leitor.nome, dias: 0, centavos: 0 };
      por[k].dias += a.dias;
      por[k].centavos += a.centavos;
    });
    var melhor = null;
    Object.keys(por).forEach(function (k) {
      var p = por[k];
      if (!melhor || p.dias > melhor.dias || (p.dias === melhor.dias && p.centavos > melhor.centavos)) { melhor = p; }
    });
    return melhor;
  }

  function pintar() {
    var ctx = D.contexto();
    var lista = atrasados(ctx);
    var dataTxt = R.formatarData(ctx.hoje);
    var total = lista.reduce(function (s, a) { return s + a.centavos; }, 0);
    var top = maisAtrasado(lista);

    $('txt-multas').textContent = Object.keys(R.POLITICAS).map(function (t) {
      return NOMES[t].toLowerCase() + ' ' + R.formatarMoeda(R.POLITICAS[t].multaDia) + ' por dia';
    }).join('; ');
    $('txt-hoje').textContent = dataTxt;
    $('res-qtd').textContent = String(lista.length);
    $('res-multa').textContent = R.formatarMoeda(total / 100);
    $('res-leitor').textContent = top ? top.nome : 'Nenhum';
    $('res-leitor-detalhe').textContent = top ? 'Leitor com mais atraso: ' + plural(top.dias, 'dia', 'dias') + ' somados' : 'Leitor com mais atraso';

    $('lista-atrasos').innerHTML = lista.map(function (a) {
      return '<tr>' +
        '<th scope="row" data-label="Leitor" class="cell-nome">' + UI.escapeHtml(a.leitor.nome) + ' <span class="muted">(' + UI.escapeHtml(a.leitor.matricula) + ')</span></th>' +
        '<td data-label="Tipo">' + NOMES[a.leitor.tipo] + '</td>' +
        '<td data-label="Livro">' + UI.escapeHtml(a.titulo) + '</td>' +
        '<td data-label="Prevista">' + R.formatarData(a.e.dataPrevista) + '</td>' +
        '<td data-label="Dias de atraso" class="num">' + UI.badgeStatus('atrasado', plural(a.dias, 'dia', 'dias')) + '</td>' +
        '<td data-label="Multa" class="num"><strong>' + R.formatarMoeda(a.centavos / 100) + '</strong></td>' +
        '<td data-label="Ação" class="cell-acao"><button class="btn btn--secondary btn--sm" type="button" data-devolver data-matricula="' + UI.escapeHtml(a.leitor.matricula) + '" data-isbn="' + UI.escapeHtml(a.e.isbn) + '" aria-label="Devolver ' + UI.escapeHtml(a.titulo) + ' de ' + UI.escapeHtml(a.leitor.nome) + '">Devolver</button></td></tr>';
    }).join('');
    $('tabela-wrap').hidden = lista.length === 0;
    $('vazio').hidden = lista.length !== 0;
    $('vazio-data').textContent = dataTxt;
  }

  var pendente = null; /* { matricula, isbn, gatilho } aguardando confirmação */

  function fecharConfirmacao() {
    pendente = null;
    $('confirmar-devolucao').hidden = true;
  }

  function registrar(matricula, isbn) {
    var r = D.registrarDevolucao(matricula, isbn);
    if (!r.ok) { UI.toast(r.erros[0].mensagem, { tipo: 'erro' }); return; }
    var livro = r.livro.titulo;
    UI.toast(r.multaCentavos > 0
      ? 'Devolução registrada: "' + livro + '". Multa de ' + R.formatarMoeda(r.multa) + ' por ' + plural(r.diasAtraso, 'dia', 'dias') + ' de atraso.'
      : 'Devolução registrada: "' + livro + '". Sem multa.', { tipo: 'sucesso', duracao: 8000 });
    var outro = document.querySelector('[data-devolver]');
    (outro || $('atualizar')).focus();
  }

  $('lista-atrasos').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-devolver]') : null;
    if (!b) { return; }
    var matricula = b.getAttribute('data-matricula'), isbn = b.getAttribute('data-isbn');
    var ctx = D.contexto();
    var item = atrasados(ctx).filter(function (a) { return a.e.isbn === isbn && String(a.leitor.matricula).toUpperCase() === matricula.toUpperCase(); })[0];
    if (!item || item.centavos <= 0) { registrar(matricula, isbn); return; }
    pendente = { matricula: matricula, isbn: isbn, gatilho: b };
    $('confirmar-texto').textContent = '"' + item.titulo + '", devolvido por ' + item.leitor.nome + ': ' + plural(item.dias, 'dia', 'dias') +
      ' de atraso. Multa a cobrar: ' + R.formatarMoeda(item.centavos / 100) + '. Confirme só depois de cobrar a multa.';
    $('confirmar-ok').textContent = 'Confirmar devolução com multa de ' + R.formatarMoeda(item.centavos / 100);
    $('confirmar-devolucao').hidden = false;
    $('confirmar-ok').focus();
  });

  $('confirmar-ok').addEventListener('click', function () {
    var p = pendente;
    fecharConfirmacao();
    if (p) { registrar(p.matricula, p.isbn); }
  });
  $('confirmar-cancelar').addEventListener('click', function () {
    var g = pendente && pendente.gatilho;
    fecharConfirmacao();
    if (g && document.body.contains(g)) { g.focus(); } else { $('atualizar').focus(); }
  });

  $('atualizar').addEventListener('click', function () {
    pintar();
    var n = document.querySelectorAll('[data-devolver]').length;
    $('aviso-atualizar').textContent = 'Lista atualizada: ' + (n === 0 ? 'nenhum atraso' : plural(n, 'empréstimo atrasado', 'empréstimos atrasados')) + '.';
  });
  document.addEventListener('biblioteca:dados', function () { fecharConfirmacao(); pintar(); });
  pintar();
})();
