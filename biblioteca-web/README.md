# Biblioteca Escolar - front-end (Etapa 8)

Interface em HTML, CSS e JavaScript puros, sem back-end e sem build. Os dados ficam no `localStorage` do navegador.

## Estrutura

```
biblioteca-web/
  html/        index, catalogo, leitores, emprestimos, atrasos
  css/         tokens.css (variáveis), base.css, components.css, paginas.css
  javascript/  regras.js (regras de negócio), dados.js (armazenamento),
               ui.js (helpers), um script por página, animacoes.js
```

Os scripts são clássicos (sem ES modules) e compartilham o namespace global `Biblioteca`.
Todas as regras (prazo, limite, multa, validações) estão em `javascript/regras.js`.

## Como abrir

- **Navegador:** abra `html/index.html` com duplo clique.
- **NetBeans:** File > New Project > HTML5/JavaScript > "HTML5/JS Application with Existing Sources", apontando para a pasta `biblioteca-web`. Depois clique com o botão direito em `html/index.html` > Run File.

## Internet

A fonte Manrope e a biblioteca GSAP (animações) vêm de CDN. Sem internet, a página usa a fonte do sistema e funciona normalmente, só sem animações.

## Dados de demonstração

- Na primeira abertura o sistema cria 8 livros, 4 leitores e 4 empréstimos (dois deles atrasados para o leitor A2).
- **Redefinir:** use o botão "Redefinir dados" no rodapé de qualquer página.
- **Simular outro dia:** altere a "Data de demonstração" no rodapé (por exemplo, 17 dias à frente) para ver atrasos e multas. "Usar data real" desfaz o ajuste.
- Para testes de regras no terminal: `node javascript/regras.js`.
