/* ============================================================================
   home.js - comportamento de html/index.html
   - preenche as regras por tipo (data-regra="TIPO.campo") a partir de Biblioteca.Regras.POLITICAS
   - preenche os números do acervo (ids num-*) a partir de Biblioteca.Dados
   - card "Empréstimo rápido": matrícula + livro (select), validação em tempo real
     com Regras.validarEmprestimo, grava com Dados.registrarEmprestimo e mostra toast
   Depende de: regras.js, dados.js, ui.js (nessa ordem de disponibilidade).
   ========================================================================== */
(function () {
  'use strict';

  var B = window.Biblioteca;
  var R = B.Regras, D = B.Dados, UI = B.UI;

  function $(id) { return document.getElementById(id); }

  /* ---------- regras por tipo ---------- */

  function pintarRegras() {
    var els = document.querySelectorAll('[data-regra]');
    for (var i = 0; i < els.length; i++) {
      var partes = els[i].getAttribute('data-regra').split('.');
      var pol = R.POLITICAS[partes[0]];
      if (!pol) { continue; }
      var v = pol[partes[1]];
      if (partes[1] === 'prazo') { els[i].textContent = v + ' dias'; }
      else if (partes[1] === 'limite') { els[i].textContent = v + ' livros'; }
      else if (partes[1] === 'multaDia') { els[i].textContent = R.formatarMoeda(v); }
    }
  }

  /* ---------- números do acervo ---------- */

  function definirNumero(id, valor) {
    var el = $(id);
    if (!el) { return; }
    el.setAttribute('data-count-to', String(valor));
    el.textContent = valor.toLocaleString('pt-BR');
  }

  function pintarNumeros() {
    var ctx = D.contexto();
    var abertos = R.emprestimosAbertos(ctx.emprestimos);
    var atrasados = abertos.filter(function (e) { return R.estaAtrasado(e, ctx.hoje); });
    var exemplares = ctx.livros.reduce(function (s, l) { return s + l.total; }, 0);
    var disponiveis = ctx.livros.reduce(function (s, l) { return s + l.disponiveis; }, 0);
    definirNumero('num-livros', ctx.livros.length);
    definirNumero('num-leitores', ctx.leitores.length);
    definirNumero('num-abertos', abertos.length);
    definirNumero('num-atrasos', atrasados.length);
    if ($('num-exemplares')) { $('num-exemplares').textContent = disponiveis + ' de ' + exemplares + ' exemplares disponíveis'; }
    if ($('num-data')) { $('num-data').textContent = R.formatarData(ctx.hoje); }
  }

  /* ---------- empréstimo rápido ---------- */

  var form = $('form-emprestimo');
  var previa = $('previa-emprestimo');

  function pintarSelect() {
    var livros = D.listarLivros();
    UI.preencherSelect($('isbn'), livros, {
      placeholder: 'Escolha um livro',
      valor: function (l) { return l.isbn; },
      rotulo: function (l) {
        var st = l.disponiveis > 0 ? l.disponiveis + ' disponível' + (l.disponiveis > 1 ? 'is' : '') : 'sem exemplar';
        return l.titulo + ' (' + l.isbn + ') - ' + st;
      }
    });
  }

  function dadosForm() {
    return { matricula: form.elements.matricula.value, isbn: form.elements.isbn.value };
  }

  function escreverPrevia(html) { previa.innerHTML = html; }

  function atualizarPrevia() {
    var d = dadosForm();
    if (!d.matricula.trim() && !d.isbn) {
      escreverPrevia('Digite a matrícula e escolha um livro para ver a validação.');
      return;
    }
    var ctx = D.contexto();
    var v = R.validarEmprestimo(d, ctx);
    var leitor = d.matricula.trim() ? D.buscarLeitor(d.matricula) : null;
    if (v.ok) {
      var livro = D.buscarLivro(d.isbn);
      var prevista = R.calcularDataPrevista(leitor.tipo, ctx.hoje);
      escreverPrevia('<strong>Pode emprestar.</strong> ' + UI.escapeHtml(leitor.nome) + ' (' + (leitor.tipo === 'ALUNO' ? 'aluno' : 'professor') + ') leva "' +
        UI.escapeHtml(livro.titulo) + '". Devolução prevista em ' + R.formatarData(prevista) + '.');
      return;
    }
    // só mostra erro de campo já preenchido, para não acusar o que o usuário ainda vai digitar
    var relevantes = v.erros.filter(function (e) { return e.campo === 'matricula' ? d.matricula.trim() : d.isbn; });
    if (!relevantes.length) {
      escreverPrevia('Falta preencher ' + (!d.matricula.trim() ? 'a matrícula' : 'o livro') + '.');
      return;
    }
    escreverPrevia('<strong>Atenção:</strong><ul>' + relevantes.map(function (e) { return '<li>' + UI.escapeHtml(e.mensagem) + '</li>'; }).join('') + '</ul>');
  }

  function aoEnviar(e) {
    e.preventDefault();
    UI.limparErros(form);
    var d = dadosForm();
    var r = D.registrarEmprestimo(d.matricula, d.isbn);
    if (!r.ok) {
      UI.mostrarErros(form, r.erros);
      return;
    }
    var leitor = D.buscarLeitor(r.emprestimo.matricula);
    UI.toast('Empréstimo registrado para ' + leitor.nome + '. Devolva "' + r.livro.titulo + '" até ' + R.formatarData(r.emprestimo.dataPrevista) + '.', { tipo: 'sucesso', duracao: 7000 });
    form.reset();
    escreverPrevia('Empréstimo registrado. Digite outra matrícula para continuar.');
  }

  function iniciar() {
    pintarRegras();
    pintarNumeros();
    if (!form) { return; }
    pintarSelect();
    form.addEventListener('input', function () { UI.limparErros(form); atualizarPrevia(); });
    form.addEventListener('change', function () { UI.limparErros(form); atualizarPrevia(); });
    form.addEventListener('submit', aoEnviar);
    document.addEventListener('biblioteca:dados', function () {
      pintarSelect();
      pintarNumeros();
      atualizarPrevia();
    });
  }

  iniciar();
})();
