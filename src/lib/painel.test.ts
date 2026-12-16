import { describe, expect, it } from 'vitest'
import {
  carregarDados,
  dadosIniciais,
  exportarDados,
  importarDados,
  salvarDados,
} from './estado'
import {
  adicionarTarefa,
  alternarConclusao,
  filtrarTarefas,
  moverTarefa,
  ordenarTarefas,
  resumoTarefas,
  tarefaVencida,
} from './tarefas'
import {
  adicionarTransacao,
  categoriasUnicas,
  despesasPorCategoria,
  formatarReais,
  reaisParaCentavos,
  resumoFinancas,
} from './financas'
import {
  CHAVE_TEMA,
  alternarTema,
  aplicarTema,
  lerTema,
  resolverTemaInicial,
  salvarTema,
} from './tema'
import {
  adicionarLivro,
  alternarFavorito,
  alternarLido,
  devolverLivro,
  emprestarLivro,
  estatisticasLivros,
  livroAtrasado,
  progressoMetaLeitura,
  removerLivro,
} from './biblioteca'
import {
  alternarEm,
  chaveData,
  contagemPorDia,
  diasDoMes,
  sequenciaAtual,
} from './habitos'
import {
  exportarCsvSessoes,
  formatarDuracao,
  minutosPorDia,
  registrarSessao,
  resumoFoco,
  sequenciaFocoAtual,
} from './foco'

const hoje = new Date(2026, 11, 15)
const chaveHoje = chaveData(hoje)

function armazenamentoMemoria() {
  const mapa = new Map<string, string>()
  return {
    getItem: (chave: string) => mapa.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      mapa.set(chave, valor)
    },
    mapa,
  }
}

describe('estado global e persistência', () => {
  it('nasce com os cinco domínios e salva/carrega de volta', () => {
    const dados = dadosIniciais(hoje)
    expect(dados.tarefas.length).toBeGreaterThan(0)
    expect(dados.transacoes.length).toBeGreaterThan(0)
    expect(dados.livros.length).toBeGreaterThan(0)
    expect(dados.habitos.length).toBeGreaterThan(0)
    expect(dados.metaLeitura).toBeGreaterThan(0)
    expect(dados.metaFocoMinutos).toBeGreaterThan(0)

    const memoria = armazenamentoMemoria()
    expect(salvarDados(dados, memoria)).toBe(true)
    const carregado = carregarDados(memoria)
    expect(carregado.livros).toEqual(dados.livros)
    expect(carregado.tarefas).toEqual(dados.tarefas)
  })

  it('fallback gracioso para armazenamento vazio/corrompido e importa backups', () => {
    expect(carregarDados(armazenamentoMemoria()).habitos.length).toBeGreaterThan(0)
    const corrompido = armazenamentoMemoria()
    corrompido.mapa.set('painel-m1000-v1', '{invalido')
    expect(carregarDados(corrompido).livros.length).toBeGreaterThan(0)

    const backup = exportarDados(dadosIniciais(hoje))
    expect(importarDados(backup)?.tarefas.length).toBeGreaterThan(0)
    expect(importarDados('{nada')).toBeNull()
    expect(importarDados('{"foo":1}')).toBeNull()
  })
})

describe('tarefas (kanban)', () => {
  it('cria, move, conclui, filtra por etiqueta/vencidas e resume', () => {
    let tarefas = adicionarTarefa(
      [],
      { titulo: ' Revisar física ', prioridade: 'Alta', dataLimite: '2026-12-14', etiquetas: [' estudo ', 'ESTUDO', 'prova'] },
      't1',
    )
    tarefas = adicionarTarefa(tarefas, { titulo: 'Comprar café', dataLimite: '2026-12-20' }, 't2')
    expect(tarefas).toHaveLength(2)
    const t1 = () => tarefas.find((t) => t.id === 't1')!
    expect(t1().titulo).toBe('Revisar física')
    expect(t1().etiquetas).toEqual(['estudo', 'prova'])
    expect(tarefaVencida(t1(), chaveHoje)).toBe(true)

    tarefas = moverTarefa(tarefas, 't1', 'fazendo')
    expect(t1().status).toBe('fazendo')
    tarefas = alternarConclusao(tarefas, 't1')
    expect(t1().status).toBe('concluida')
    expect(tarefaVencida(t1(), chaveHoje)).toBe(false)

    expect(filtrarTarefas(tarefas, { tag: 'ESTUDO', hojeChave: chaveHoje })).toHaveLength(1)
    expect(filtrarTarefas(tarefas, { vencidas: true, hojeChave: chaveHoje })).toHaveLength(0)

    const resumo = resumoTarefas(tarefas, chaveHoje)
    expect(resumo.total).toBe(2)
    expect(resumo.concluidas).toBe(1)
    expect(resumo.porPrioridade.Alta).toBe(1)
    expect(resumo.etiquetas).toContainEqual({ etiqueta: 'estudo', total: 1 })

    const ordenadas = ordenarTarefas(tarefas, 'prazo')
    expect(ordenadas[0]!.id).toBe('t1')
    expect(adicionarTarefa(tarefas, { titulo: '  ' }, 'tx')).toBe(tarefas)
  })
})

describe('finanças', () => {
  it('soma em centavos, resume por categoria e meses, e formata em reais', () => {
    let transacoes = adicionarTransacao([], { descricao: 'Mesada', tipo: 'entrada', valorCentavos: 50000, categoria: 'trabalho', data: '2026-12-05' }, 'f1')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Mercado', tipo: 'saida', valorCentavos: 12345, categoria: 'mercado', data: '2026-12-10' }, 'f2')
    transacoes = adicionarTransacao(transacoes, { descricao: 'X', tipo: 'saida', valorCentavos: 0, data: '2026-12-10' }, 'f3')
    expect(transacoes).toHaveLength(2)

    const resumo = resumoFinancas(transacoes, { mes: '2026-12', ate: hoje })
    expect(resumo.entradasCentavos).toBe(50000)
    expect(resumo.saldoCentavos).toBe(37655)
    expect(resumo.porCategoria).toContainEqual(
      expect.objectContaining({ categoria: 'mercado', saldoCentavos: -12345 }),
    )
    expect(resumo.porMes).toHaveLength(6)
    expect(resumo.porMes.at(-1)).toMatchObject({ mes: '2026-12', saldoCentavos: 37655 })

    expect(formatarReais(37655)).toContain('376,55')
    expect(reaisParaCentavos('12,50')).toBe(1250)
    expect(reaisParaCentavos('abc')).toBeNull()
    expect(categoriasUnicas(transacoes)).toEqual(['mercado', 'trabalho'])
  })
})

describe('despesas por categoria (gráfico)', () => {
  it('soma só saídas, ordena desc, calcula total e proporção, e filtra por mês', () => {
    let transacoes = adicionarTransacao([], { descricao: 'Mercado 1', tipo: 'saida', valorCentavos: 10000, categoria: 'mercado', data: '2026-12-10' }, 'd1')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Mercado 2', tipo: 'saida', valorCentavos: 5000, categoria: 'mercado', data: '2026-12-11' }, 'd2')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Ônibus', tipo: 'saida', valorCentavos: 5000, categoria: 'transporte', data: '2026-12-12' }, 'd3')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Livro', tipo: 'saida', valorCentavos: 2500, categoria: 'livros', data: '2026-12-13' }, 'd4')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Salário', tipo: 'entrada', valorCentavos: 99999, categoria: 'trabalho', data: '2026-12-05' }, 'd5')
    transacoes = adicionarTransacao(transacoes, { descricao: 'Mercado novembro', tipo: 'saida', valorCentavos: 7777, categoria: 'mercado', data: '2026-11-10' }, 'd6')

    const decembro = despesasPorCategoria(transacoes, { mes: '2026-12' })
    expect(decembro.totalCentavos).toBe(22500)
    expect(decembro.categorias).toEqual([
      { categoria: 'mercado', valorCentavos: 15000, percentual: 66.7 },
      { categoria: 'transporte', valorCentavos: 5000, percentual: 22.2 },
      { categoria: 'livros', valorCentavos: 2500, percentual: 11.1 },
    ])

    // Sem filtro de mês, novembro entra e o total muda (mesma fonte de dados).
    const geral = despesasPorCategoria(transacoes)
    expect(geral.totalCentavos).toBe(30277)
    expect(geral.categorias[0]).toMatchObject({ categoria: 'mercado', valorCentavos: 22777 })
  })

  it('desempata alfabético, ignora valor ≤ 0 e trata vazio/categoria vazia', () => {
    const empatadas = despesasPorCategoria([
      { id: 'x1', descricao: 'B', tipo: 'saida', valorCentavos: 1000, categoria: 'padaria', data: '2026-12-01' },
      { id: 'x2', descricao: 'A', tipo: 'saida', valorCentavos: 1000, categoria: 'açougue', data: '2026-12-01' },
      { id: 'x3', descricao: 'Z', tipo: 'saida', valorCentavos: 0, categoria: 'padaria', data: '2026-12-01' },
      { id: 'x4', descricao: 'S/C', tipo: 'saida', valorCentavos: 500, categoria: '  ', data: '2026-12-01' },
    ])
    expect(empatadas.categorias.map((c) => c.categoria)).toEqual(['açougue', 'padaria', 'outros'])
    expect(empatadas.totalCentavos).toBe(2500)

    expect(despesasPorCategoria([])).toEqual({ categorias: [], totalCentavos: 0 })
    expect(despesasPorCategoria([], { mes: '2026-12' }).totalCentavos).toBe(0)
  })
})

describe('tema claro/escuro', () => {
  function alvoTeste() {
    const classes = new Set<string>()
    return {
      classes,
      classList: {
        toggle: (token: string, force?: boolean) => {
          if (force) classes.add(token)
          else classes.delete(token)
          return classes.has(token)
        },
      },
    }
  }

  it('persistido vence; sem valor salvo, respeita prefers-color-scheme', () => {
    expect(resolverTemaInicial('escuro', false)).toBe('escuro')
    expect(resolverTemaInicial('claro', true)).toBe('claro')
    expect(resolverTemaInicial(null, true)).toBe('escuro')
    expect(resolverTemaInicial(null, false)).toBe('claro')
    expect(resolverTemaInicial('valor-invalido', true)).toBe('escuro')

    const memoria = armazenamentoMemoria()
    expect(salvarTema('escuro', memoria)).toBe(true)
    expect(memoria.mapa.get(CHAVE_TEMA)).toBe('escuro')
    expect(lerTema(memoria, false)).toBe('escuro')
    expect(lerTema(armazenamentoMemoria(), true)).toBe('escuro')
    expect(lerTema(null, false)).toBe('claro')
  })

  it('alternarTema alterna a classe dark e persiste a escolha', () => {
    const memoria = armazenamentoMemoria()
    const alvo = alvoTeste()

    const escuro = alternarTema('claro', memoria, alvo)
    expect(escuro).toBe('escuro')
    expect(alvo.classes.has('dark')).toBe(true)
    expect(memoria.mapa.get(CHAVE_TEMA)).toBe('escuro')
    expect(lerTema(memoria, false)).toBe('escuro')

    const claro = alternarTema(escuro, memoria, alvo)
    expect(claro).toBe('claro')
    expect(alvo.classes.has('dark')).toBe(false)
    expect(memoria.mapa.get(CHAVE_TEMA)).toBe('claro')

    aplicarTema('escuro', alvo)
    expect(alvo.classes.has('dark')).toBe(true)
    aplicarTema('claro', alvo)
    expect(alvo.classes.has('dark')).toBe(false)
  })
})

describe('biblioteca e empréstimos', () => {
  it('empresta com prazo, detecta atraso, bloqueia remoção e devolve', () => {
    let livros = adicionarLivro([], { titulo: ' Duna ', autor: 'Frank Herbert', paginas: 680, nota: 9 }, 'l1')
    expect(livros[0]!.titulo).toBe('Duna')
    expect(livros[0]!.nota).toBe(5)

    livros = emprestarLivro(livros, 'l1', ' Ana ', 1, hoje)
    expect(livros[0]!.emprestadoPara).toBe('Ana')
    expect(livros[0]!.emprestimoAte).toBe('2026-12-16')
    expect(livroAtrasado(livros[0]!, '2026-12-17')).toBe(true)
    expect(removerLivro(livros, 'l1')).toEqual(livros)

    livros = devolverLivro(livros, 'l1')
    expect(livros[0]!.emprestadoPara).toBeNull()
    expect(livroAtrasado(livros[0]!, '2026-12-17')).toBe(false)

    livros = alternarLido(livros, 'l1')
    livros = alternarFavorito(livros, 'l1')
    const stats = estatisticasLivros(livros, chaveHoje)
    expect(stats.lidos).toBe(1)
    expect(stats.favoritos).toBe(1)
    expect(stats.paginasLidas).toBe(680)
    expect(progressoMetaLeitura(livros, 4).percentual).toBe(25)
    expect(removerLivro(livros, 'l1')).toHaveLength(0)
  })
})

describe('foco (pomodoro) e hábitos', () => {
  it('registra sessões, calcula semana/sequência e exporta CSV', () => {
    let sessoes = registrarSessao([], { data: chaveHoje, minutos: 25, rotulo: ' Física ' }, 's1')
    sessoes = registrarSessao(sessoes, { data: chaveData(new Date(2026, 11, 14)), minutos: 50 }, 's2')
    sessoes = registrarSessao(sessoes, { data: chaveHoje, minutos: 0 }, 's3')
    expect(sessoes).toHaveLength(2)

    const resumo = resumoFoco(sessoes, hoje)
    expect(resumo.minutosHoje).toBe(25)
    expect(resumo.minutosSemana).toBe(75)
    expect(resumo.sequenciaDias).toBe(2)
    expect(sequenciaFocoAtual(sessoes, hoje)).toBe(2)
    expect(minutosPorDia(sessoes, [chaveHoje])[0]!.minutos).toBe(25)
    expect(formatarDuracao(80)).toBe('1h 20min')

    const csv = exportarCsvSessoes(sessoes)
    expect(csv.startsWith('\uFEFFdata;rotulo;minutos')).toBe(true)
    expect(csv).toContain('Física')
  })

  it('hábitos: alterna registros, sequência e contagem do mês', () => {
    const base = dadosIniciais(hoje).habitos
    const chave = '2026-12-01'
    const alterados = alternarEm(base, base[0]!.id, chave)
    expect(alterados[0]!.registros[chave]).toBe(true)
    expect(sequenciaAtual(alterados[0]!, hoje)).toBeGreaterThanOrEqual(1)

    const dias = diasDoMes(hoje)
    expect(dias).toHaveLength(31)
    const contagem = contagemPorDia(alterados, dias)
    expect(contagem.find((c) => c.chave === chave)!.total).toBeGreaterThanOrEqual(1)
  })
})
