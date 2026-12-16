# 🎛️ Painel M-1000 — Dashboard pessoal completo

> **React 19 + Tailwind CSS v4 + Vite + TypeScript** — um dashboard pessoal com
> **seis áreas integradas**: visão geral, kanban de tarefas, foco/pomodoro,
> hábitos com heatmap mensal, biblioteca com empréstimos e finanças pessoais.
> Tudo persistido em uma única chave do `localStorage`, com backup JSON
> (exportar/importar) — nenhum servidor necessário.

🔗 **Abra o painel:** https://m100-rose.github.io/painel-m1000/

![Print do Painel M-1000: visão geral com tarefas, foco, hábitos e saldo do mês](prints/painel.png)

## ✨ Novidades

- **🌙 Tema claro/escuro:** botão no cabeçalho alterna o tema, persiste a escolha em
  `painel-m1000-tema` no `localStorage` e, na primeira visita, respeita
  `prefers-color-scheme`. No Tailwind CSS v4, o `dark:` é baseado em classe
  (`@custom-variant dark` em `src/index.css` + classe `.dark` no `<html>`), com
  script inline no `index.html` para não piscar o tema errado ao carregar.
- **💸 Gráfico de despesas por categoria:** barras horizontais (categoria, valor em
  R$ e proporção do total) na Visão geral (mês atual) e em Finanças (mês do filtro).
  Os dados vêm de `despesasPorCategoria` (`src/lib/financas.ts`), calculados dos
  mesmos lançamentos dos cards — sem números duplicados. Acessível: resumo via
  `role="img"`/`aria-label` e tabela `sr-only` equivalente, com estado vazio.
- **🧪 Testes:** novos casos para a agregação por categoria (soma, ordenação,
  total, filtro por mês) e para o toggle de tema (alterna a classe `dark` +
  persiste), seguindo o setup atual (Vitest, sem novas dependências).

## 🧩 Áreas do painel

| Aba | O que faz |
|---|---|
| 🏠 **Visão geral** | Cards de tarefas abertas/vencidas, foco de hoje, hábitos da semana e saldo do mês; próximas tarefas por prazo, hábitos de hoje (toque para marcar), gráfico de saldo de 6 meses, progresso da meta de leitura e alertas de livros atrasados |
| ✅ **Tarefas** | Kanban em 3 colunas (pendente/fazendo/concluída) com prioridade, prazo, etiquetas clicáveis; busca, filtros (status, prioridade, etiqueta, só vencidas), ordenação, concluir todas e apagar concluídas |
| 🍅 **Foco** | Pomodoro funcional (15/25/50 min, pausar/continuar/concluir registra a sessão), meta diária editável com barra de progresso, gráfico dos últimos 7 dias, registro manual de sessões, histórico e **exportação CSV** |
| 🌱 **Hábitos** | Grade semanal com sequências (atual e recorde), metas editáveis por hábito, marcar hoje em todos, copiar resumo em texto, limpar a semana e **heatmap mensal** de intensidade |
| 📚 **Biblioteca** | Livros com nota em estrelas, favorito, lido/não lido, **empréstimos com prazo e alerta de atraso** (livro emprestado não pode ser removido), estatísticas, meta anual de leitura e filtros/ordenação completos |
| 💰 **Finanças** | Lançamentos de entrada/saída em centavos com edição, filtros por tipo/categoria/mês/busca, resumo do mês, totais **por categoria**, gráfico de 6 meses clicável e saldo geral |

## 💾 Persistência e backup

- Todos os dados vivem em `painel-m1000-v1` no `localStorage` e são salvos a cada mudança.
- **Exportar backup** baixa um JSON completo; **Importar backup** restaura (com validação).
- **Redefinir** volta ao conjunto inicial de demonstração.
- As regras de negócio ficam em funções puras e testáveis (`src/lib/`), separadas da UI.

## 🚀 Como rodar

```bash
npm install
npm run dev     # desenvolvimento
npm test        # Vitest: estado/persistência, tarefas, finanças/despesas por categoria, tema, biblioteca, foco e hábitos
npm run lint    # oxlint
npm run build   # typecheck + build de produção em dist/
```

## 🗂 Estrutura

```
src/
  lib/
    estado.ts       # DadosPainel, chave única, carregar/salvar, backup, dados iniciais
    tarefas.ts      # kanban: filtros, ordenação, vencidas, resumo por etiqueta
    financas.ts     # centavos, categorias, resumo mensal, série de 6 meses e despesas por categoria
    tema.ts         # tema claro/escuro: resolver inicial, persistir e alternar classe
    biblioteca.ts   # livros, notas, empréstimos/atraso, estatísticas e meta
    foco.ts         # sessões, sequência de dias, CSV e gráficos de minutos
    habitos.ts      # grade semanal, sequências, heatmap mensal (da base tailwind-habitos)
    painel.test.ts  # suíte Vitest (11 testes)
  App.tsx           # as 6 abas, formulários, pomodoro e composição da tela
  main.tsx / index.css
```

Feito por [Kaike Guerlinguer (@M100-ROSE)](https://github.com/M100-ROSE) ·
deploy automático no GitHub Pages a cada push (testes + build no CI).
