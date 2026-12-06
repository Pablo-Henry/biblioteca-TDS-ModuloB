/* ============================================================================
   emprestimos.js - comportamento de html/emprestimos.html
   - abas acessíveis Emprestar / Devolver (role=tablist, setas, Home/End)
   - Emprestar: pré-visualização (data prevista, limite restante) e
     Dados.registrarEmprestimo; erros por campo via UI.mostrarErros
   - Devolver: livros em aberto do leitor, multa calculada por Regras e
     Dados.registrarDevolucao
   - tabela de empréstimos em aberto, repintada a cada mudança de dados
   ========================================================================== */
(function () {
  'use strict';

  var B = window.Biblioteca;
  var R = B.Regras, D = B.Dados, UI = B.UI;
  var NOMES = { ALUNO: 'aluno', PROFESSOR: 'professor' };
  var esc = UI.escapeHtml;

  function $(id) { return document.getElementById(id); }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  var abas = [$('aba-emprestar'), $('aba-devolver')];
  var formEmp = $('form-emprestar'), formDev = $('form-devolver');
  var resultado = $('resultado');

  /* ---------- abas ---------- */

  function ativar(i, foco) {
    abas.forEach(function (aba, j) {
      var ativa = i === j;
      aba.setAttribute('aria-selected', ativa ? 'true' : 'false');
      aba.tabIndex = ativa ? 0 : -1;
      $(aba.getAttribute('aria-controls')).hidden = !ativa;
    });
    if (foco) { abas[i].focus(); }
  }

  abas.forEach(function (aba, i) {
    aba.addEventListener('click', function () { ativar(i, false); });
    aba.addEventListener('keydown', function (e) {
      var alvo = null;
      if (e.key === 'ArrowRight') { alvo = (i + 1) % abas.length; }
      else if (e.key === 'ArrowLeft') { alvo = (i - 1 + abas.length) % abas.length; }
      else if (e.key === 'Home') { alvo = 0; }
      else if (e.key === 'End') { alvo = abas.length - 1; }
      if (alvo !== null) { e.preventDefault(); ativar(alvo, true); }
    });
  });

  /* ---------- utilidades ---------- */

  function limparResultado() { resultado.hidden = true; resultado.innerHTML = ''; resultado.className = 'callout'; }

  function mostrarResultado(html, alerta) {
    resultado.className = 'callout' + (alerta ? ' callout--alerta' : '');
    resultado.innerHTML = html;
    resultado.hidden = false;
    resultado.focus();
  }

  function linhasPreview(titulo, itens, avisos) {
    return '<h3>' + esc(titulo) + '</h3>' +
      (itens.length ? '<dl class="preview__list">' + itens.map(function (i) {
        return '<div><dt>' + esc(i[0]) + '</dt><dd' + (i[2] ? ' class="' + i[2] + '"' : '') + '>' + esc(i[1]) + '</dd></div>';
      }).join('') + '</dl>' : '') +
      (avisos || []).map(function (a) { return '<p class="preview__aviso">' + esc(a) + '</p>'; }).join('');
  }

  /* ---------- Emprestar ---------- */

  function pintarLivros() {
    UI.preencherSelect($('emp-isbn'), D.listarLivros().sort(function (a, b) { return a.titulo.localeCompare(b.titulo, 'pt-BR'); }), {
      placeholder: 'Escolha o livro',
      valor: function (l) { return l.isbn; },
      rotulo: function (l) { return l.titulo + (l.disponiveis > 0 ? ' (' + l.disponiveis + ' disponível' + (l.disponiveis === 1 ? '' : 'is') + ')' : ' (indisponível)'); }
    });
  }

  function previaEmprestar() {
    var ctx = D.contexto();
    var mat = formEmp.elements.matricula.value.trim();
    var isbn = formEmp.elements.isbn.value;
    var leitor = mat ? D.buscarLeitor(mat) : null;
    var box = $('prev-emprestar');
    if (!mat) {
      box.innerHTML = linhasPreview('Pré-visualização', [], ['Informe a matrícula e escolha o livro para ver a data prevista e o limite restante.']);
      return;
    }
    if (!leitor) {
      box.innerHTML = linhasPreview('Pré-visualização', [], ['Nenhum leitor com a matrícula ' + mat + '. Confira o número ou cadastre o leitor.']);
      return;
    }
    var pol = R.POLITICAS[leitor.tipo];
    var abertos = R.emprestimosAbertos(ctx.emprestimos, leitor.matricula).length;
    var restante = Math.max(0, pol.limite - abertos);
    var itens = [
      ['Leitor', leitor.nome + ' (' + NOMES[leitor.tipo] + ')'],
      ['Limite restante', plural(restante, 'livro', 'livros') + ' de ' + pol.limite + (restante > 0 ? ', ' + (restante - 1) + ' depois deste' : '')]
    ];
    var avisos = [];
    if (isbn) {
      itens.push(['Retirada', R.formatarData(ctx.hoje)]);
      itens.push(['Devolução prevista', R.formatarData(R.calcularDataPrevista(leitor.tipo, ctx.hoje)) + ' (' + plural(pol.prazo, 'dia', 'dias') + ')', 'preview__destaque']);
      var v = R.validarEmprestimo({ matricula: mat, isbn: isbn }, ctx);
      avisos = v.erros.map(function (e) { return e.mensagem; });
    }
    box.innerHTML = linhasPreview('Pré-visualização', itens, avisos);
  }

  function aoEmprestar(e) {
    e.preventDefault();
    UI.limparErros(formEmp);
    limparResultado();
    var f = formEmp.elements;
    var r = D.registrarEmprestimo(f.matricula.value, f.isbn.value);
    if (!r.ok) { UI.mostrarErros(formEmp, r.erros); return; }
    var leitor = D.buscarLeitor(r.emprestimo.matricula);
    formEmp.reset();
    mostrarResultado('<h3>Empréstimo registrado</h3><p>"' + esc(r.livro.titulo) + '" está com ' + esc(leitor.nome) +
      '. Devolução prevista para <strong>' + R.formatarData(r.emprestimo.dataPrevista) + '</strong>.</p>', false);
    UI.toast('Empréstimo registrado para ' + leitor.nome + '.', { tipo: 'sucesso' });
  }

  /* ---------- Devolver ---------- */

  function livrosDoLeitor() {
    var ctx = D.contexto();
    var mat = formDev.elements.matricula.value.trim();
    var leitor = mat ? D.buscarLeitor(mat) : null;
    var abertos = leitor ? R.emprestimosAbertos(ctx.emprestimos, leitor.matricula) : [];
    return { ctx: ctx, mat: mat, leitor: leitor, abertos: abertos };
  }

  function tituloDe(ctx, isbn) {
    var l = ctx.livros.filter(function (x) { return x.isbn === isbn; })[0];
    return l ? l.titulo : 'ISBN ' + isbn;
  }

  function pintarAbertosDoLeitor() {
    var s = livrosDoLeitor();
    var sel = formDev.elements.isbn;
    var ph = !s.mat ? 'Informe a matrícula primeiro' : (!s.leitor ? 'Matrícula não encontrada' : (s.abertos.length ? 'Escolha o livro' : 'Nenhum livro em aberto'));
    UI.preencherSelect(sel, s.abertos, {
      placeholder: ph,
      valor: function (e) { return e.isbn; },
      rotulo: function (e) { return tituloDe(s.ctx, e.isbn) + ' (prevista ' + R.formatarData(e.dataPrevista) + ')'; }
    });
    previaDevolver();
  }

  function previaDevolver() {
    var s = livrosDoLeitor();
    var isbn = formDev.elements.isbn.value;
    var box = $('prev-devolver');
    var btn = $('dev-confirmar');
    btn.firstChild.nodeValue = 'Confirmar devolução';
    var emp = s.abertos.filter(function (e) { return e.isbn === isbn; })[0];
    if (!s.mat) { box.innerHTML = linhasPreview('Pré-visualização', [], ['Informe a matrícula para listar os livros que o leitor tem em aberto.']); return; }
    if (!s.leitor) { box.innerHTML = linhasPreview('Pré-visualização', [], ['Nenhum leitor com a matrícula ' + s.mat + '. Confira o número.']); return; }
    if (!emp) {
      box.innerHTML = linhasPreview('Pré-visualização', [['Leitor', s.leitor.nome + ' (' + NOMES[s.leitor.tipo] + ')']],
        [s.abertos.length ? 'Escolha o livro que será devolvido para ver o atraso e a multa.' : s.leitor.nome + ' não tem livros em aberto.']);
      return;
    }
    var dias = R.diasAtraso(emp, s.ctx.hoje);
    var multa = R.calcularMulta(emp, s.ctx.hoje, s.leitor.tipo);
    var itens = [
      ['Leitor', s.leitor.nome + ' (' + NOMES[s.leitor.tipo] + ')'],
      ['Livro', tituloDe(s.ctx, emp.isbn)],
      ['Devolução prevista', R.formatarData(emp.dataPrevista)],
      ['Devolvendo em', R.formatarData(s.ctx.hoje)],
      ['Dias de atraso', String(dias), dias > 0 ? 'preview__alerta' : ''],
      ['Multa a cobrar', R.formatarMoeda(multa), dias > 0 ? 'preview__alerta preview__destaque' : 'preview__destaque']
    ];
    box.innerHTML = linhasPreview('Pré-visualização', itens, dias > 0 ? ['Este livro está atrasado. Confirme só depois de cobrar a multa de ' + R.formatarMoeda(multa) + '.'] : []);
    if (dias > 0) { btn.firstChild.nodeValue = 'Confirmar devolução com multa de ' + R.formatarMoeda(multa); }
  }

  function aoDevolver(e) {
    e.preventDefault();
    UI.limparErros(formDev);
    limparResultado();
    var f = formDev.elements;
    var r = D.registrarDevolucao(f.matricula.value, f.isbn.value);
    if (!r.ok) { UI.mostrarErros(formDev, r.erros); return; }
    var leitor = D.buscarLeitor(r.emprestimo.matricula);
    formDev.reset();
    pintarAbertosDoLeitor();
    if (r.multaCentavos > 0) {
      mostrarResultado('<h3>Devolução registrada com multa</h3><p>"' + esc(r.livro.titulo) + '" devolvido por ' + esc(leitor.nome) + ' com <strong>' +
        plural(r.diasAtraso, 'dia', 'dias') + ' de atraso</strong>. Multa a cobrar: <strong class="callout__valor">' + R.formatarMoeda(r.multa) + '</strong>.</p>', true);
      UI.toast('Devolução registrada. Multa de ' + R.formatarMoeda(r.multa) + ' por ' + plural(r.diasAtraso, 'dia', 'dias') + ' de atraso.', { tipo: 'sucesso', duracao: 8000 });
    } else {
      mostrarResultado('<h3>Devolução registrada</h3><p>"' + esc(r.livro.titulo) + '" devolvido por ' + esc(leitor.nome) + ' dentro do prazo. Multa: <strong class="callout__valor">' + R.formatarMoeda(0) + '</strong>.</p>', false);
      UI.toast('Devolução registrada. Multa: ' + R.formatarMoeda(0) + '.', { tipo: 'sucesso' });
    }
  }

  /* ---------- tabela de abertos ---------- */

  function pintarTabela() {
    var ctx = D.contexto();
    var abertos = R.emprestimosAbertos(ctx.emprestimos).sort(function (a, b) { return a.dataPrevista < b.dataPrevista ? -1 : a.dataPrevista > b.dataPrevista ? 1 : 0; });
    $('lista-abertos').innerHTML = abertos.map(function (e) {
      var leitor = D.buscarLeitor(e.matricula);
      var nome = leitor ? leitor.nome : e.matricula;
      var atrasado = R.estaAtrasado(e, ctx.hoje);
      var venceHoje = e.dataPrevista === ctx.hoje;
      var badge = atrasado ? UI.badgeStatus('atrasado', 'Atrasado (' + plural(R.diasAtraso(e, ctx.hoje), 'dia', 'dias') + ')')
        : (venceHoje ? UI.badgeStatus('indisponivel', 'Vence hoje') : UI.badgeStatus('disponivel', 'No prazo'));
      var titulo = tituloDe(ctx, e.isbn);
      return '<tr>' +
        '<th scope="row" data-label="Leitor" class="cell-nome">' + esc(nome) + ' <span class="muted">(' + esc(e.matricula) + ')</span></th>' +
        '<td data-label="Livro">' + esc(titulo) + '</td>' +
        '<td data-label="Retirada">' + R.formatarData(e.dataEmprestimo) + '</td>' +
        '<td data-label="Prevista">' + R.formatarData(e.dataPrevista) + '</td>' +
        '<td data-label="Situação">' + badge + '</td>' +
        '<td data-label="Ação" class="cell-acao"><button class="btn btn--secondary btn--sm" type="button" data-devolver data-matricula="' + esc(e.matricula) + '" data-isbn="' + esc(e.isbn) + '" aria-label="Devolver ' + esc(titulo) + ' de ' + esc(nome) + '">Devolver</button></td></tr>';
    }).join('');
    $('contagem').textContent = abertos.length === 0 ? 'Nenhum empréstimo em aberto' : plural(abertos.length, 'empréstimo em aberto', 'empréstimos em aberto');
    $('vazio').hidden = abertos.length !== 0;
    document.querySelector('.table-wrap').hidden = abertos.length === 0;
  }

  /* ---------- eventos ---------- */

  formEmp.addEventListener('submit', aoEmprestar);
  formEmp.addEventListener('reset', function () { UI.limparErros(formEmp); setTimeout(previaEmprestar, 0); });
  formEmp.addEventListener('input', previaEmprestar);
  formEmp.addEventListener('change', previaEmprestar);

  formDev.addEventListener('submit', aoDevolver);
  formDev.addEventListener('reset', function () { UI.limparErros(formDev); setTimeout(pintarAbertosDoLeitor, 0); });
  formDev.elements.matricula.addEventListener('input', pintarAbertosDoLeitor);
  formDev.elements.isbn.addEventListener('change', previaDevolver);

  $('lista-abertos').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-devolver]') : null;
    if (!b) { return; }
    limparResultado();
    ativar(1, false);
    UI.limparErros(formDev);
    formDev.elements.matricula.value = b.getAttribute('data-matricula');
    pintarAbertosDoLeitor();
    formDev.elements.isbn.value = b.getAttribute('data-isbn');
    previaDevolver();
    $('painel-devolver').scrollIntoView({ block: 'center' });
    $('dev-confirmar').focus();
  });
  $('vazio-emprestar').addEventListener('click', function () {
    ativar(0, false);
    formEmp.elements.matricula.focus();
  });

  document.addEventListener('biblioteca:dados', function () {
    pintarLivros();
    previaEmprestar();
    pintarAbertosDoLeitor();
    pintarTabela();
  });

  pintarLivros();
  previaEmprestar();
  pintarAbertosDoLeitor();
  pintarTabela();
})();
