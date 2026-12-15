export type StatusTarefa = 'pendente' | 'fazendo' | 'concluida'
export type Prioridade = 'Baixa' | 'Media' | 'Alta'

export interface Tarefa {
  id: string
  titulo: string
  descricao: string
  status: StatusTarefa
  prioridade: Prioridade
  /** 'yyyy-mm-dd' ou null */
  dataLimite: string | null
  etiquetas: string[]
  criadaEm: string
}

export interface NovaTarefa {
  titulo: string
  descricao?: string
  status?: StatusTarefa
  prioridade?: Prioridade
  dataLimite?: string | null
  etiquetas?: string[]
}

export const STATUS_TAREFAS: readonly StatusTarefa[] = ['pendente', 'fazendo', 'concluida']
export const PRIORIDADES: readonly Prioridade[] = ['Baixa', 'Media', 'Alta']

/** Normaliza textos de prioridade variados ('alta', 'Média'…) para o padrão. */
export function normalizarPrioridade(texto: string): Prioridade {
  const chave = texto.trim().toLowerCase()
  if (chave === 'alta') return 'Alta'
  if (chave === 'baixa') return 'Baixa'
  return 'Media'
}

/** Limpa etiquetas: trim, sem vazias nem duplicadas (ignora maiúsculas). */
export function normalizarEtiquetas(etiquetas: readonly string[]): string[] {
  const vistas = new Set<string>()
  const resultado: string[] = []
  for (const item of etiquetas) {
    const limpa = item.trim()
    const chave = limpa.toLowerCase()
    if (limpa && !vistas.has(chave)) {
      vistas.add(chave)
      resultado.push(limpa)
    }
  }
  return resultado
}

/** Converte o texto "estudo, prova" do formulário em lista de etiquetas. */
export function etiquetasDeTexto(texto: string): string[] {
  return normalizarEtiquetas(texto.split(','))
}

export function criarTarefa(entrada: NovaTarefa, id: string): Tarefa {
  return {
    id,
    titulo: entrada.titulo.trim(),
    descricao: (entrada.descricao ?? '').trim(),
    status: entrada.status ?? 'pendente',
    prioridade: entrada.prioridade ?? 'Media',
    dataLimite: entrada.dataLimite ?? null,
    etiquetas: normalizarEtiquetas(entrada.etiquetas ?? []),
    criadaEm: new Date().toISOString(),
  }
}

/** Adiciona uma tarefa (ignora título vazio). */
export function adicionarTarefa(tarefas: Tarefa[], entrada: NovaTarefa, id: string): Tarefa[] {
  if (!entrada.titulo.trim()) return tarefas
  return [criarTarefa(entrada, id), ...tarefas]
}

export function atualizarTarefa(tarefas: Tarefa[], id: string, patch: Partial<NovaTarefa>): Tarefa[] {
  return tarefas.map((t) => {
    if (t.id !== id) return t
    return {
      ...t,
      ...(patch.titulo !== undefined ? { titulo: patch.titulo.trim() || t.titulo } : {}),
      ...(patch.descricao !== undefined ? { descricao: patch.descricao.trim() } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.prioridade !== undefined ? { prioridade: patch.prioridade } : {}),
      ...(patch.dataLimite !== undefined ? { dataLimite: patch.dataLimite } : {}),
      ...(patch.etiquetas !== undefined ? { etiquetas: normalizarEtiquetas(patch.etiquetas) } : {}),
    }
  })
}

export function moverTarefa(tarefas: Tarefa[], id: string, status: StatusTarefa): Tarefa[] {
  return tarefas.map((t) => (t.id === id ? { ...t, status } : t))
}

/** Alterna concluída ↔ pendente (reabrir volta para pendente). */
export function alternarConclusao(tarefas: Tarefa[], id: string): Tarefa[] {
  return tarefas.map((t) =>
    t.id === id ? { ...t, status: t.status === 'concluida' ? 'pendente' : 'concluida' } : t,
  )
}

export function removerTarefa(tarefas: Tarefa[], id: string): Tarefa[] {
  return tarefas.filter((t) => t.id !== id)
}

export function concluirTodasTarefas(tarefas: Tarefa[]): Tarefa[] {
  return tarefas.map((t) => (t.status === 'concluida' ? t : { ...t, status: 'concluida' as const }))
}

export function apagarConcluidas(tarefas: Tarefa[]): Tarefa[] {
  return tarefas.filter((t) => t.status !== 'concluida')
}

export function tarefaVencida(tarefa: Tarefa, hojeChave: string): boolean {
  return tarefa.status !== 'concluida' && tarefa.dataLimite !== null && tarefa.dataLimite < hojeChave
}

export interface FiltrosTarefas {
  status?: StatusTarefa | 'todas'
  prioridade?: Prioridade | 'todas'
  busca?: string
  tag?: string
  vencidas?: boolean
  hojeChave: string
}

export function filtrarTarefas(tarefas: Tarefa[], filtros: FiltrosTarefas): Tarefa[] {
  const busca = (filtros.busca ?? '').trim().toLowerCase()
  const tag = (filtros.tag ?? '').trim().toLowerCase()
  return tarefas.filter((t) => {
    if (filtros.status && filtros.status !== 'todas' && t.status !== filtros.status) return false
    if (filtros.prioridade && filtros.prioridade !== 'todas' && t.prioridade !== filtros.prioridade) return false
    if (filtros.vencidas && !tarefaVencida(t, filtros.hojeChave)) return false
    if (tag && !t.etiquetas.some((e) => e.toLowerCase() === tag)) return false
    if (busca && !`${t.titulo} ${t.descricao}`.toLowerCase().includes(busca)) return false
    return true
  })
}

export type OrdenacaoTarefas = 'recentes' | 'prazo' | 'prioridade'

export function ordenarTarefas(tarefas: Tarefa[], modo: OrdenacaoTarefas): Tarefa[] {
  const lista = [...tarefas]
  if (modo === 'prazo') {
    lista.sort((a, b) => (a.dataLimite ?? '9999-12-31').localeCompare(b.dataLimite ?? '9999-12-31'))
  } else if (modo === 'prioridade') {
    const peso = (p: Prioridade) => PRIORIDADES.indexOf(p)
    lista.sort((a, b) => peso(b.prioridade) - peso(a.prioridade))
  }
  return lista
}

export interface ResumoTarefas {
  total: number
  pendentes: number
  fazendo: number
  concluidas: number
  vencidas: number
  percentualConcluido: number
  porPrioridade: Record<Prioridade, number>
  etiquetas: { etiqueta: string; total: number }[]
}

export function resumoTarefas(tarefas: Tarefa[], hojeChave: string): ResumoTarefas {
  const mapa = new Map<string, { etiqueta: string; total: number }>()
  for (const tarefa of tarefas) {
    for (const etiqueta of tarefa.etiquetas) {
      const chave = etiqueta.toLowerCase()
      const atual = mapa.get(chave)
      mapa.set(chave, { etiqueta: atual?.etiqueta ?? etiqueta, total: (atual?.total ?? 0) + 1 })
    }
  }
  const concluidas = tarefas.filter((t) => t.status === 'concluida').length
  return {
    total: tarefas.length,
    pendentes: tarefas.filter((t) => t.status === 'pendente').length,
    fazendo: tarefas.filter((t) => t.status === 'fazendo').length,
    concluidas,
    vencidas: tarefas.filter((t) => tarefaVencida(t, hojeChave)).length,
    percentualConcluido: tarefas.length === 0 ? 0 : Math.round((concluidas / tarefas.length) * 100),
    porPrioridade: {
      Baixa: tarefas.filter((t) => t.prioridade === 'Baixa').length,
      Media: tarefas.filter((t) => t.prioridade === 'Media').length,
      Alta: tarefas.filter((t) => t.prioridade === 'Alta').length,
    },
    etiquetas: [...mapa.values()].sort((a, b) => b.total - a.total || a.etiqueta.localeCompare(b.etiqueta, 'pt-BR')),
  }
}
