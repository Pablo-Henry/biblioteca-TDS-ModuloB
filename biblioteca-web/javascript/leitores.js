/* ============================================================================
   leitores.js - comportamento de html/leitores.html
   - cards de regras por tipo (valores lidos de Regras.POLITICAS)
   - cadastro: Dados.cadastrarLeitor (valida com Regras.validarLeitor)
   - lista com tipo, empréstimos em aberto / limite e situação, busca por
     nome ou matrícula (Regras.normalizar)
   ========================================================================== */
(function () {
  'use strict';

  var B = window.Biblioteca;
  var R = B.Regras, D = B.Dados, UI = B.UI;
  var NOMES = { ALUNO: 'Aluno', PROFESSOR: 'Professor' };

  function $(id) { return document.getElementById(id); }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  var form = $('form-leitor');
  var selTipo = $('tipo');
  var busca = $('busca');

  function regrasTexto(tipo) {
    var p = R.POLITICAS[tipo];
    return plural(p.prazo, 'dia', 'dias') + ' de prazo, até ' + plural(p.limite, 'livro', 'livros') +
      ', multa de ' + R.formatarMoeda(p.multaDia) + ' por dia.';
  }

  function pintarRegras() {
    $('cards-regras').innerHTML = Object.keys(R.POLITICAS).map(function (tipo) {
      var p = R.POLITICAS[tipo];
      return '<section class="rule-type" aria-labelledby="regra-' + tipo + '">' +
        '<h3 id="regra-' + tipo + '">' + NOMES[tipo] + '</h3>' +
        '<ul class="rule-list">' +
        '<li><span><strong>' + plural(p.prazo, 'dia', 'dias') + '</strong> de prazo de devolução</span></li>' +
        '<li><span>Até <strong>' + plural(p.limite, 'livro', 'livros') + '</strong> ao mesmo tempo</span></li>' +
        '<li><span>Multa de <strong>' + R.formatarMoeda(p.multaDia) + '</strong> por dia de atraso</span></li>' +
        '</ul></section>';
    }).join('');
    UI.preencherSelect(selTipo, Object.keys(R.POLITICAS), {
      placeholder: 'Escolha o tipo',
      valor: function (t) { return t; },
      rotulo: function (t) { return NOMES[t]; }
    });
  }

  function mostrarRegraDoTipo() {
    $('regra-tipo').textContent = selTipo.value
      ? NOMES[selTipo.value] + ': ' + regrasTexto(selTipo.value)
      : 'Escolha o tipo para ver prazo, limite e multa.';
  }

  function linha(l, ctx) {
    var abertos = R.emprestimosAbertos(ctx.emprestimos, l.matricula);
    var atrasados = abertos.filter(function (e) { return R.estaAtrasado(e, ctx.hoje); }).length;
    var limite = R.POLITICAS[l.tipo].limite;
    var situacao = atrasados > 0
      ? UI.badgeStatus('atrasado', 'Em atraso (' + atrasados + ')')
      : UI.badgeStatus('disponivel', 'Regular');
    return '<tr>' +
      '<th scope="row" data-label="Nome" class="cell-nome">' + UI.escapeHtml(l.nome) + '</th>' +
      '<td data-label="Matrícula">' + UI.escapeHtml(l.matricula) + '</td>' +
      '<td data-label="Tipo">' + NOMES[l.tipo] + '</td>' +
      '<td data-label="Em aberto" class="num">' + abertos.length + ' de ' + limite + '</td>' +
      '<td data-label="Situação">' + situacao + '</td></tr>';
  }

  function pintarLista() {
    var ctx = D.contexto();
    var termo = R.normalizar(busca.value);
    var todos = ctx.leitores.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var res = todos.filter(function (l) {
      return !termo || R.normalizar(l.nome).indexOf(termo) !== -1 || R.normalizar(l.matricula).indexOf(termo) !== -1;
    });
    $('lista-leitores').innerHTML = res.map(function (l) { return linha(l, ctx); }).join('');
    $('contagem').textContent = res.length === 0 ? 'Nenhum leitor encontrado'
      : (termo ? res.length + ' de ' + todos.length + ' leitores encontrados' : plural(res.length, 'leitor cadastrado', 'leitores cadastrados'));
    $('tabela-wrap').hidden = res.length === 0;
    $('vazio').hidden = res.length !== 0;
    if (res.length === 0) {
      $('vazio-texto').textContent = todos.length === 0
        ? 'Ainda não há leitores. Cadastre o primeiro no formulário acima.'
        : 'Nenhum nome ou matrícula combina com "' + busca.value.trim() + '". Confira a escrita ou limpe a busca.';
      $('vazio-limpar').hidden = todos.length === 0;
    }
  }

  function aoCadastrar(e) {
    e.preventDefault();
    UI.limparErros(form);
    var f = form.elements;
    var r = D.cadastrarLeitor({ matricula: f.matricula.value, nome: f.nome.value, tipo: f.tipo.value });
    if (!r.ok) { UI.mostrarErros(form, r.erros); return; }
    busca.value = '';
    form.reset();
    mostrarRegraDoTipo();
    UI.toast(r.leitor.nome + ' cadastrado como ' + NOMES[r.leitor.tipo].toLowerCase() + ', matrícula ' + r.leitor.matricula + '.', { tipo: 'sucesso' });
    f.nome.focus();
  }

  pintarRegras();
  pintarLista();
  mostrarRegraDoTipo();
  form.addEventListener('submit', aoCadastrar);
  form.addEventListener('reset', function () { UI.limparErros(form); setTimeout(mostrarRegraDoTipo, 0); });
  selTipo.addEventListener('change', mostrarRegraDoTipo);
  busca.addEventListener('input', pintarLista);
  $('form-busca').addEventListener('submit', function (e) { e.preventDefault(); });
  $('vazio-limpar').addEventListener('click', function () { busca.value = ''; pintarLista(); busca.focus(); });
  document.addEventListener('biblioteca:dados', pintarLista);
})();
