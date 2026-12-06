/* ============================================================================
   animacoes.js - Biblioteca.Animacoes
   Movimento com GSAP 3 + ScrollTrigger (CDN, com `defer`, carregados ANTES deste
   arquivo). Se window.gsap não existir, nada é escondido nem animado: a página
   fica totalmente visível e funcional. Estados iniciais ocultos são aplicados
   só aqui, via gsap.from, depois de confirmar o GSAP.
   Respeita prefers-reduced-motion com gsap.matchMedia(): no modo reduzido não há
   movimento; os contadores já aparecem com o valor final.
   Só anima transform e opacidade (nunca visibility: elementos focáveis continuam na ordem de Tab), ease power3.out; nunca layout.

   ATRIBUTOS data-anim
     data-anim="hero"     contêiner do hero. Dentro dele:
                            [data-hero-line]  linhas do título (span.line > span.line__inner), sobem em stagger
                            [data-hero-fade]  textos/botões que entram com fade-up depois do título
                            [data-hero-card]  card de vidro, entra por último
     data-anim="reveal"   o elemento surge (fade-up) ao entrar na viewport (ScrollTrigger, uma vez)
     data-anim="stagger"  os filhos diretos surgem em sequência ao entrar na viewport
                          (use data-anim-item no filho para escolher itens específicos)
     data-anim="count"    número que sobe de 0 até data-count-to (inteiro) ao entrar na viewport.
                          O texto já deve conter o valor final (vale como fallback).
     data-anim="hover"    card com leve elevação (translateY -4px) em hover, só em ponteiro fino.
                          Funciona também em elementos criados depois (delegação de eventos).
   API
     Biblioteca.Animacoes.iniciar()   roda de novo (ex.: depois de inserir seções novas); idempotente
     Biblioteca.Animacoes.disponivel  true se o GSAP carregou
   ========================================================================== */
(function () {
  'use strict';

  var raiz = window;
  raiz.Biblioteca = raiz.Biblioteca || {};

  var ctxMM = null;
  var hoverLigado = false;

  function lista(seletor, base) {
    return Array.prototype.slice.call((base || document).querySelectorAll(seletor));
  }

  function formatarInteiro(n) {
    try { return Math.round(n).toLocaleString('pt-BR'); } catch (e) { return String(Math.round(n)); }
  }

  function animarHero() {
    var hero = document.querySelector('[data-anim="hero"]');
    if (!hero) { return; }
    var linhas = lista('[data-hero-line]', hero);
    var fades = lista('[data-hero-fade]', hero);
    var card = lista('[data-hero-card]', hero);
    var tl = raiz.gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (linhas.length) { tl.from(linhas, { yPercent: 110, duration: 0.8, stagger: 0.12 }); }
    if (fades.length) { tl.from(fades, { opacity: 0, y: 16, duration: 0.6, stagger: 0.08, clearProps: 'opacity,transform' }, '-=0.45'); }
    if (card.length) { tl.from(card, { opacity: 0, y: 28, duration: 0.8, clearProps: 'opacity,transform' }, '-=0.7'); }
  }

  function reveals() {
    lista('[data-anim="reveal"]').forEach(function (el) {
      raiz.gsap.from(el, {
        opacity: 0, y: 24, duration: 0.7, ease: 'power3.out', clearProps: 'opacity,transform',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });
    lista('[data-anim="stagger"]').forEach(function (grupo) {
      var itens = lista('[data-anim-item]', grupo);
      if (!itens.length) { itens = Array.prototype.slice.call(grupo.children); }
      raiz.gsap.from(itens, {
        opacity: 0, y: 24, duration: 0.6, ease: 'power3.out', stagger: 0.1, clearProps: 'opacity,transform',
        scrollTrigger: { trigger: grupo, start: 'top 88%', once: true }
      });
    });
  }

  function contadores() {
    lista('[data-anim="count"]').forEach(function (el) {
      /* o alvo é lido do DOM a cada quadro: se home.js atualizar data-count-to
         antes ou durante a animação, o contador termina no valor atual */
      function alvoAtual() {
        var n = parseInt(el.getAttribute('data-count-to'), 10);
        return isNaN(n) ? null : n;
      }
      if (alvoAtual() === null) { return; }
      var estado = { p: 0 };
      el.textContent = formatarInteiro(0);
      raiz.gsap.to(estado, {
        p: 1, duration: 1.2, ease: 'power3.out',
        onUpdate: function () { var a = alvoAtual(); if (a !== null) { el.textContent = formatarInteiro(a * estado.p); } },
        onComplete: function () { var a = alvoAtual(); if (a !== null) { el.textContent = formatarInteiro(a); } },
        scrollTrigger: { trigger: el, start: 'top 92%', once: true }
      });
    });
  }

  function ligarHover() {
    if (hoverLigado) { return; }
    hoverLigado = true;
    function alvoDe(e) { return e.target.closest ? e.target.closest('[data-anim="hover"]') : null; }
    function mover(el, y) {
      if (raiz.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
      raiz.gsap.to(el, { y: y, duration: 0.25, ease: 'power3.out', overwrite: 'auto' });
    }
    document.addEventListener('mouseover', function (e) {
      var el = alvoDe(e);
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) { mover(el, -4); }
    });
    document.addEventListener('mouseout', function (e) {
      var el = alvoDe(e);
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) { mover(el, 0); }
    });
  }

  function iniciar() {
    if (!raiz.gsap) { return; }
    if (raiz.ScrollTrigger) { raiz.gsap.registerPlugin(raiz.ScrollTrigger); }
    if (ctxMM) { ctxMM.revert(); }

    var mm = raiz.gsap.matchMedia();
    ctxMM = mm;
    mm.add({
      comMovimento: '(prefers-reduced-motion: no-preference)',
      pontoFino: '(hover: hover) and (pointer: fine)'
    }, function (ctx) {
      if (ctx.conditions.comMovimento) {
        animarHero();
        if (raiz.ScrollTrigger) { reveals(); contadores(); }
        if (ctx.conditions.pontoFino) { ligarHover(); }
      }
    });
  }

  raiz.Biblioteca.Animacoes = { iniciar: iniciar, disponivel: !!raiz.gsap };

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', iniciar); }
  else { iniciar(); }
})();
