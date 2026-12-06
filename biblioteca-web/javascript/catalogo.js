/* ============================================================================
   catalogo.js - comportamento de html/catalogo.html
   - lista os livros de Biblioteca.Dados em cards (capa feita só com CSS)
   - busca por título em tempo real, sem diferenciar maiúsculas/acentos
     (Regras.normalizar), filtro de disponibilidade e de autor
   - contagem de resultados em região aria-live; estado vazio com ações
   - cadastro de livro: Dados.cadastrarLivro (valida com Regras.validarLivro),
     erros por campo via UI.mostrarErros, toast de confirmação
   O estado de busca/filtros vive só na página (não vai para a URL).
   ========================================================================== */
(function () {
  'use strict';

  var B = window.Biblioteca;
  var R = B.Regras, D = B.Dados, UI = B.UI;

  function $(id) { return document.getElementById(id); }

  var campoBusca = $('busca');
  var selAutor = $('filtro-autor');
  var lista = $('lista-livros');
  var contagem = $('contagem');
  var vazio = $('vazio');
  var btnLimpar = $('limpar-filtros');
  var formLivro = $('form-livro');

  function disponibilidadeAtual() {
    var marcado = document.querySelector('input[name="disponibilidade"]:checked');
    return marcado ? marcado.value : 'todos';
  }

  function hash(texto) {
    var h = 0;
    for (var i = 0; i < texto.length; i++) { h = (h * 31 + texto.charCodeAt(i)) % 9973; }
    return h;
  }

  function monograma(titulo) {
    var palavras = titulo.split(/\s+/).filter(function (p) { return p.length > 2; });
    var base = palavras.length ? palavras : titulo.split(/\s+/);
    return (base[0] ? base[0].charAt(0) : '') + (base[1] ? base[1].charAt(0) : '');
  }

  function cartao(l) {
    var disp = l.disponiveis > 0;
    var cor = (hash(l.isbn) % 4) + 1;
    return '<li class="card book-card" data-anim="hover">' +
      '<div class="cover cover--' + cor + '" aria-hidden="true"><span class="cover__mono">' + UI.escapeHtml(monograma(l.titulo).toUpperCase()) + '</span></div>' +
      '<div class="book-card__body">' +
        '<h3>' + UI.escapeHtml(l.titulo) + '</h3>' +
        '<p class="book-card__author">' + UI.escapeHtml(l.autor) + '</p>' +
        '<p class="book-card__isbn">ISBN ' + UI.escapeHtml(l.isbn) + '</p>' +
        '<div class="book-card__foot">' +
          UI.badgeStatus(disp ? 'disponivel' : 'indisponivel', disp ? 'Disponível' : 'Indisponível') +
          '<span class="book-card__copies">' + l.disponiveis + ' de ' + l.total + (l.total === 1 ? ' exemplar' : ' exemplares') + '</span>' +
        '</div>' +
      '</div>' +
    '</li>';
  }

  function filtrar(livros) {
    var termo = R.normalizar(campoBusca.value);
    var disp = disponibilidadeAtual();
    var autor = selAutor.value;
    return livros.filter(function (l) {
      if (termo && R.normalizar(l.titulo).indexOf(termo) === -1) { return false; }
      if (disp === 'disponiveis' && l.disponiveis < 1) { return false; }
      if (disp === 'indisponiveis' && l.disponiveis >= 1) { return false; }
      if (autor && l.autor !== autor) { return false; }
      return true;
    }).sort(function (a, b) { return a.titulo.localeCompare(b.titulo, 'pt-BR'); });
  }

  function filtrosAtivos() {
    return campoBusca.value.trim() !== '' || disponibilidadeAtual() !== 'todos' || selAutor.value !== '';
  }

  function pintarAutores() {
    var atual = selAutor.value;
    var autores = [];
    D.listarLivros().forEach(function (l) { if (autores.indexOf(l.autor) === -1) { autores.push(l.autor); } });
    autores.sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
    UI.preencherSelect(selAutor, autores, { placeholder: 'Todos os autores' });
    if (autores.indexOf(atual) !== -1) { selAutor.value = atual; }
  }

  function pintar() {
    var todos = D.listarLivros();
    var res = filtrar(todos);
    lista.innerHTML = res.map(cartao).join('');
    var n = res.length;
    contagem.textContent = n === 0 ? 'Nenhum livro encontrado' :
      (filtrosAtivos() ? n + ' de ' + todos.length + ' livros encontrados' : n + (n === 1 ? ' livro' : ' livros') + ' no acervo');
    btnLimpar.hidden = !filtrosAtivos();
    vazio.hidden = n !== 0;
    lista.hidden = n === 0;
    if (n === 0) {
      var termo = campoBusca.value.trim();
      $('vazio-texto').textContent = todos.length === 0
        ? 'O acervo está vazio. Cadastre o primeiro livro no formulário abaixo.'
        : (termo ? 'Nenhum título combina com "' + termo + '". ' : 'Nenhum livro atende aos filtros escolhidos. ') +
          'Limpe os filtros para ver o acervo inteiro ou cadastre o livro no formulário abaixo.';
      $('vazio-limpar').hidden = !filtrosAtivos();
    }
  }

  function limparFiltros() {
    campoBusca.value = '';
    selAutor.value = '';
    document.querySelector('input[name="disponibilidade"][value="todos"]').checked = true;
    pintar();
    campoBusca.focus();
  }

  /* ---------- cadastro ---------- */

  function aoCadastrar(e) {
    e.preventDefault();
    UI.limparErros(formLivro);
    var f = formLivro.elements;
    var dados = {
      titulo: f.titulo.value,
      autor: f.autor.value,
      isbn: f.isbn.value.replace(/[\s-]/g, ''),
      total: f.total.value
    };
    var r = D.cadastrarLivro(dados);
    if (!r.ok) {
      UI.mostrarErros(formLivro, r.erros);
      return;
    }
    UI.toast('Livro "' + r.livro.titulo + '" cadastrado com ' + r.livro.total + (r.livro.total === 1 ? ' exemplar.' : ' exemplares.'), { tipo: 'sucesso' });
    formLivro.reset();
    f.total.value = 1;
    f.titulo.focus();
  }

  function iniciar() {
    pintarAutores();
    pintar();
    campoBusca.addEventListener('input', pintar);
    $('form-busca').addEventListener('submit', function (e) { e.preventDefault(); });
    selAutor.addEventListener('change', pintar);
    document.querySelectorAll('input[name="disponibilidade"]').forEach(function (r) { r.addEventListener('change', pintar); });
    btnLimpar.addEventListener('click', limparFiltros);
    $('vazio-limpar').addEventListener('click', limparFiltros);
    formLivro.addEventListener('submit', aoCadastrar);
    formLivro.addEventListener('reset', function () { UI.limparErros(formLivro); setTimeout(function () { formLivro.elements.total.value = 1; }, 0); });
    document.addEventListener('biblioteca:dados', function () { pintarAutores(); pintar(); });
  }

  iniciar();
})();
