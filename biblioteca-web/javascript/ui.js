/* ============================================================================
   ui.js - Biblioteca.UI
   Helpers de interface compartilhados. Carregue depois de dados.js/regras.js.
   O markup de header/rodapé é ESTÁTICO em cada HTML (copie de index.html); este
   script só liga o comportamento. Inicia sozinho em DOMContentLoaded.

   CONVENÇÕES DE MARKUP
     Menu:      <button data-nav-toggle aria-controls="menu-principal" aria-expanded="false"> + <nav id="menu-principal" data-nav>
                (o <html> recebe a classe "js" por script inline no <head>; sem JS o menu fica aberto)
     Link ativo: setado automaticamente (aria-current="page") comparando o nome do arquivo do href.
     Rodapé:    <div data-demo-controls></div> recebe o controle de data de demonstração + "Redefinir dados".
     Campo:     <div class="field"> <label for="x">..</label> <input id="x" name="x"> <p class="field__error" id="erro-x" hidden></p> </div>
                (se o <p class="field__error"> não existir, mostrarErros cria um)
     Resumo:    opcional <div data-form-summary role="alert"> no formulário recebe a lista de erros.

   API
     UI.toast(mensagem, { tipo: 'sucesso'|'erro'|'info', duracao: 5000 })  -> aviso em região role="status"
     UI.mostrarErros(form, erros)   marca campos (aria-invalid, aria-describedby), mostra mensagens, foca o 1º inválido
     UI.limparErros(form)           remove marcações e mensagens
     UI.escapeHtml(texto)           -> string segura para innerHTML
     UI.preencherSelect(select, itens, { valor: fn, rotulo: fn, placeholder: 'Escolha...' })
     UI.badgeStatus(tipo, texto)    -> HTML do badge; tipo: 'disponivel'|'indisponivel'|'atrasado'|'neutro'
     UI.iniciar()                   chamado automaticamente (menu, link ativo, controle de data)
   ========================================================================== */
(function () {
  'use strict';

  var raiz = (typeof window !== 'undefined' ? window : globalThis);
  raiz.Biblioteca = raiz.Biblioteca || {};

  function escapeHtml(t) {
    return String(t == null ? '' : t)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- toast ---------- */

  var regiaoToast = null;

  function obterRegiao() {
    if (regiaoToast && document.body.contains(regiaoToast)) { return regiaoToast; }
    regiaoToast = document.createElement('div');
    regiaoToast.className = 'toast-region';
    regiaoToast.setAttribute('role', 'status');
    regiaoToast.setAttribute('aria-live', 'polite');
    document.body.appendChild(regiaoToast);
    return regiaoToast;
  }

  function toast(mensagem, opcoes) {
    opcoes = opcoes || {};
    var tipo = opcoes.tipo || 'info';
    var duracao = opcoes.duracao == null ? 5000 : opcoes.duracao;
    var el = document.createElement('div');
    el.className = 'toast toast--' + tipo;
    var texto = document.createElement('span');
    texto.textContent = mensagem;
    var fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'toast__close';
    fechar.setAttribute('aria-label', 'Fechar aviso');
    fechar.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    el.appendChild(texto);
    el.appendChild(fechar);
    obterRegiao().appendChild(el);

    var timer = null;
    function remover() {
      clearTimeout(timer);
      if (el.parentNode) { el.parentNode.removeChild(el); }
    }
    fechar.addEventListener('click', remover);
    if (duracao > 0) { timer = setTimeout(remover, duracao); }
    return remover;
  }

  /* ---------- menu mobile ---------- */

  function iniciarMenu() {
    var botao = document.querySelector('[data-nav-toggle]');
    var nav = document.querySelector('[data-nav]');
    if (!botao || !nav) { return; }

    function definir(aberto) {
      botao.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      nav.classList.toggle('is-open', aberto);
    }
    botao.addEventListener('click', function () {
      definir(botao.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && botao.getAttribute('aria-expanded') === 'true') {
        definir(false);
        botao.focus();
      }
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) { definir(false); }
    });
    definir(false);
  }

  function marcarLinkAtivo() {
    var atual = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    var links = document.querySelectorAll('[data-nav] a[href]');
    for (var i = 0; i < links.length; i++) {
      var alvo = links[i].getAttribute('href').split('#')[0].split('/').pop().toLowerCase();
      if (alvo === atual) { links[i].setAttribute('aria-current', 'page'); }
      else { links[i].removeAttribute('aria-current'); }
    }
  }

  /* ---------- formulários ---------- */

  function campoDe(form, nome) {
    return form.elements[nome] || null;
  }

  function limparErros(form) {
    var invalidos = form.querySelectorAll('[aria-invalid="true"]');
    for (var i = 0; i < invalidos.length; i++) {
      invalidos[i].removeAttribute('aria-invalid');
      var restantes = (invalidos[i].getAttribute('aria-describedby') || '').split(' ').filter(function (id) { return id && id.indexOf('erro-') !== 0; });
      if (restantes.length) { invalidos[i].setAttribute('aria-describedby', restantes.join(' ')); }
      else { invalidos[i].removeAttribute('aria-describedby'); }
    }
    var msgs = form.querySelectorAll('.field__error');
    for (var j = 0; j < msgs.length; j++) { msgs[j].textContent = ''; msgs[j].hidden = true; }
    var resumo = form.querySelector('[data-form-summary]');
    if (resumo) { resumo.innerHTML = ''; resumo.hidden = true; }
  }

  function mostrarErros(form, erros) {
    limparErros(form);
    var primeiro = null;
    var semCampo = [];
    erros.forEach(function (erro) {
      var campo = campoDe(form, erro.campo);
      if (!campo || campo.nodeType !== 1) { semCampo.push(erro); return; }
      var wrapper = campo.closest('.field') || campo.parentNode;
      var id = 'erro-' + (form.id || 'form') + '-' + erro.campo;
      var msg = wrapper.querySelector('.field__error');
      if (!msg) {
        msg = document.createElement('p');
        msg.className = 'field__error';
        wrapper.appendChild(msg);
      }
      msg.id = id;
      msg.hidden = false;
      msg.textContent = (msg.textContent ? msg.textContent + ' ' : '') + erro.mensagem;
      campo.setAttribute('aria-invalid', 'true');
      var ids = (campo.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
      if (ids.indexOf(id) === -1) { ids.push(id); }
      campo.setAttribute('aria-describedby', ids.join(' '));
      if (!primeiro) { primeiro = campo; }
    });
    var resumo = form.querySelector('[data-form-summary]');
    if (resumo && erros.length) {
      resumo.hidden = false;
      resumo.innerHTML = '<strong>Revise ' + (erros.length === 1 ? 'o campo indicado' : 'os ' + erros.length + ' campos indicados') + ':</strong><ul>' +
        erros.map(function (e) { return '<li>' + escapeHtml(e.mensagem) + '</li>'; }).join('') + '</ul>';
    } else if (semCampo.length) {
      toast(semCampo[0].mensagem, { tipo: 'erro' });
    }
    if (primeiro) { primeiro.focus(); }
  }

  function preencherSelect(select, itens, opcoes) {
    opcoes = opcoes || {};
    var valorAtual = select.value;
    var html = '';
    if (opcoes.placeholder) { html += '<option value="">' + escapeHtml(opcoes.placeholder) + '</option>'; }
    itens.forEach(function (item) {
      var v = opcoes.valor ? opcoes.valor(item) : item;
      var r = opcoes.rotulo ? opcoes.rotulo(item) : item;
      html += '<option value="' + escapeHtml(v) + '">' + escapeHtml(r) + '</option>';
    });
    select.innerHTML = html;
    if (valorAtual) { select.value = valorAtual; }
  }

  function badgeStatus(tipo, texto) {
    var icones = {
      disponivel: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      indisponivel: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M3 8h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
      atrasado: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path d="M8 3v6M8 12v.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
      neutro: ''
    };
    var classe = 'badge badge--' + (icones[tipo] !== undefined ? tipo : 'neutro');
    return '<span class="' + classe + '">' + (icones[tipo] || '') + escapeHtml(texto) + '</span>';
  }

  /* ---------- controle de data de demonstração (rodapé) ---------- */

  function iniciarControleData() {
    var alvo = document.querySelector('[data-demo-controls]');
    var D = raiz.Biblioteca.Dados;
    if (!alvo || !D) { return; }
    alvo.innerHTML =
      '<label class="demo-bar__label" for="demo-data">Data de demonstração</label>' +
      '<input class="demo-bar__input" type="date" id="demo-data" name="demo-data">' +
      '<button class="demo-bar__btn" type="button" data-demo="hoje">Usar data real</button>' +
      '<button class="demo-bar__btn" type="button" data-demo="redefinir">Redefinir dados</button>' +
      '<span class="demo-bar__status" role="status" aria-live="polite"></span>';
    var input = alvo.querySelector('input');
    var status = alvo.querySelector('.demo-bar__status');

    function atualizar() {
      input.value = D.hoje();
      status.textContent = D.hojeAjustado() ? 'Data simulada ativa.' : '';
    }
    input.addEventListener('change', function () {
      if (input.value) {
        D.definirHoje(input.value);
        atualizar();
        toast('Data de demonstração: ' + raiz.Biblioteca.Regras.formatarData(input.value) + '.', { tipo: 'info' });
      }
    });
    alvo.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-demo]') : null;
      if (!b) { return; }
      if (b.getAttribute('data-demo') === 'hoje') {
        D.definirHoje(null);
        atualizar();
      } else if (raiz.confirm('Apagar os dados salvos e voltar aos dados de demonstração?')) {
        D.redefinir();
        atualizar();
        toast('Dados de demonstração restaurados.', { tipo: 'sucesso' });
      }
    });
    document.addEventListener('biblioteca:dados', atualizar);
    atualizar();
  }

  function iniciar() {
    obterRegiao(); /* região aria-live vazia no DOM antes do primeiro toast */
    iniciarMenu();
    marcarLinkAtivo();
    iniciarControleData();
  }

  raiz.Biblioteca.UI = {
    toast: toast,
    mostrarErros: mostrarErros,
    limparErros: limparErros,
    escapeHtml: escapeHtml,
    preencherSelect: preencherSelect,
    badgeStatus: badgeStatus,
    iniciar: iniciar
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', iniciar); }
    else { iniciar(); }
  }
})();
