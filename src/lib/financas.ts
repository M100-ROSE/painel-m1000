export type TipoTransacao = 'entrada' | 'saida'

export interface Transacao {
  id: string
  descricao: string
  tipo: TipoTransacao
  /** Valor em centavos (inteiro > 0) */
  valorCentavos: number
  categoria: string
  /** 'yyyy-mm-dd' */
  data: string
}

export interface NovaTransacao {
  descricao: string
  tipo: TipoTransacao
  valorCentavos: number
  categoria?: string
  data: string
}

/** Formata centavos como real: 37655 → "R$ 376,55". */
export function formatarReais(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100)
}

/** Converte o valor digitado ("12,5" ou "12.5") para centavos. Null se inválido. */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/\./g, '').replace(',', '.')
  const numero = Number(limpo)
  if (!Number.isFinite(numero) || numero <= 0) return null
  return Math.round(numero * 100)
}

export function criarTransacao(entrada: NovaTransacao, id: string): Transacao {
  return {
    id,
    descricao: entrada.descricao.trim(),
    tipo: entrada.tipo,
    valorCentavos: Math.max(0, Math.round(entrada.valorCentavos)),
    categoria: entrada.categoria?.trim() || 'outros',
    data: entrada.data,
  }
}

/** Adiciona uma transação (ignora descrição vazia ou valor ≤ 0). */
export function adicionarTransacao(transacoes: Transacao[], entrada: NovaTransacao, id: string): Transacao[] {
  if (!entrada.descricao.trim() || entrada.valorCentavos <= 0) return transacoes
  return [criarTransacao(entrada, id), ...transacoes]
}

export function atualizarTransacao(transacoes: Transacao[], id: string, entrada: NovaTransacao): Transacao[] {
  if (!entrada.descricao.trim() || entrada.valorCentavos <= 0) return transacoes
  return transacoes.map((t) => (t.id === id ? criarTransacao(entrada, id) : t))
}

export function removerTransacao(transacoes: Transacao[], id: string): Transacao[] {
  return transacoes.filter((t) => t.id !== id)
}

export interface FiltrosTransacoes {
  tipo?: TipoTransacao | 'todas'
  categoria?: string
  /** 'yyyy-mm' */
  mes?: string
  busca?: string
}

export function filtrarTransacoes(transacoes: Transacao[], filtros: FiltrosTransacoes): Transacao[] {
  const busca = (filtros.busca ?? '').trim().toLowerCase()
  return transacoes.filter((t) => {
    if (filtros.tipo && filtros.tipo !== 'todas' && t.tipo !== filtros.tipo) return false
    if (filtros.categoria && t.categoria !== filtros.categoria) return false
    if (filtros.mes && !t.data.startsWith(filtros.mes)) return false
    if (busca && !t.descricao.toLowerCase().includes(busca)) return false
    return true
  })
}

export function categoriasUnicas(transacoes: Transacao[]): string[] {
  return [...new Set(transacoes.map((t) => t.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Chaves 'yyyy-mm' dos últimos `quantidade` meses até a data informada. */
export function mesesRecentes(quantidade: number, ate: Date): string[] {
  const chaves: string[] = []
  for (let i = quantidade - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(ate.getFullYear(), ate.getMonth() - i, 1))
    chaves.push(d.toISOString().slice(0, 7))
  }
  return chaves
}

export interface ResumoFinancas {
  mes: string | null
  totalTransacoes: number
  entradasCentavos: number
  saidasCentavos: number
  saldoCentavos: number
  porCategoria: {
    categoria: string
    entradasCentavos: number
    saidasCentavos: number
    saldoCentavos: number
  }[]
  porMes: {
    mes: string
    entradasCentavos: number
    saidasCentavos: number
    saldoCentavos: number
  }[]
}

export function resumoFinancas(
  transacoes: Transacao[],
  opcoes: { mes?: string; ate?: Date } = {},
): ResumoFinancas {
  const ate = opcoes.ate ?? new Date()
  const filtradas = opcoes.mes ? transacoes.filter((t) => t.data.startsWith(opcoes.mes!)) : transacoes
  const somar = (lista: Transacao[], tipo: TipoTransacao) =>
    lista.filter((t) => t.tipo === tipo).reduce((soma, t) => soma + t.valorCentavos, 0)

  const mapa = new Map<string, { categoria: string; entradasCentavos: number; saidasCentavos: number }>()
  for (const t of filtradas) {
    const item = mapa.get(t.categoria) ?? { categoria: t.categoria, entradasCentavos: 0, saidasCentavos: 0 }
    if (t.tipo === 'entrada') item.entradasCentavos += t.valorCentavos
    else item.saidasCentavos += t.valorCentavos
    mapa.set(t.categoria, item)
  }
  const porCategoria = [...mapa.values()]
    .map((c) => ({ ...c, saldoCentavos: c.entradasCentavos - c.saidasCentavos }))
    .sort((a, b) => b.saidasCentavos - a.saidasCentavos || a.categoria.localeCompare(b.categoria, 'pt-BR'))

  const porMes = mesesRecentes(6, ate).map((mes) => {
    const doMes = transacoes.filter((t) => t.data.startsWith(mes))
    const entradas = somar(doMes, 'entrada')
    const saidas = somar(doMes, 'saida')
    return { mes, entradasCentavos: entradas, saidasCentavos: saidas, saldoCentavos: entradas - saidas }
  })

  const entradas = somar(filtradas, 'entrada')
  const saidas = somar(filtradas, 'saida')
  return {
    mes: opcoes.mes ?? null,
    totalTransacoes: filtradas.length,
    entradasCentavos: entradas,
    saidasCentavos: saidas,
    saldoCentavos: entradas - saidas,
    porCategoria,
    porMes,
  }
}

export interface DespesaPorCategoria {
  categoria: string
  /** Soma das saídas da categoria, em centavos. */
  valorCentavos: number
  /** Participação no total de despesas (0–100, uma casa decimal). */
  percentual: number
}

export interface DespesasPorCategoria {
  categorias: DespesaPorCategoria[]
  /** Total de despesas consideradas, em centavos. */
  totalCentavos: number
}

/**
 * Agrega apenas as despesas (saídas > 0) por categoria, da maior para a menor
 * (desempate alfabético pt-BR). `opcoes.mes` ('yyyy-mm') restringe o período.
 * Função pura: é a única fonte do gráfico de despesas — cards e gráfico
 * derivam dos mesmos lançamentos, sem números duplicados na UI.
 */
export function despesasPorCategoria(
  transacoes: Transacao[],
  opcoes: { mes?: string } = {},
): DespesasPorCategoria {
  const mapa = new Map<string, number>()
  for (const t of transacoes) {
    if (t.tipo !== 'saida' || t.valorCentavos <= 0) continue
    if (opcoes.mes && !t.data.startsWith(opcoes.mes)) continue
    const categoria = t.categoria.trim() || 'outros'
    mapa.set(categoria, (mapa.get(categoria) ?? 0) + t.valorCentavos)
  }

  const totalCentavos = [...mapa.values()].reduce((soma, valor) => soma + valor, 0)
  const categorias = [...mapa.entries()]
    .map(([categoria, valorCentavos]) => ({
      categoria,
      valorCentavos,
      percentual: totalCentavos > 0 ? Math.round((valorCentavos / totalCentavos) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.valorCentavos - a.valorCentavos || a.categoria.localeCompare(b.categoria, 'pt-BR'))

  return { categorias, totalCentavos }
}
