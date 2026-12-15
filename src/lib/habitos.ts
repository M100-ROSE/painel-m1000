export interface Habito {
  id: string
  nome: string
  icone: string
  /** Meta semanal: quantos dias por semana (1–7) */
  metaSemanal: number
  /** Chaves 'yyyy-mm-dd' marcadas */
  registros: Record<string, true>
}

export const HABITOS_INICIAIS: Habito[] = [
  { id: 'estudar-fisica', nome: 'Estudar física', icone: '⚛️', metaSemanal: 5, registros: {} },
  { id: 'ler-astronomia', nome: 'Ler sobre astronomia', icone: '🔭', metaSemanal: 4, registros: {} },
  { id: 'programar', nome: 'Programar algo novo', icone: '💻', metaSemanal: 6, registros: {} },
  { id: 'praticar-musica', nome: 'Praticar música', icone: '🎵', metaSemanal: 3, registros: {} },
  { id: 'exercicio', nome: 'Se exercitar', icone: '🏃', metaSemanal: 4, registros: {} },
  { id: 'dormir-cedo', nome: 'Dormir até 22h', icone: '🌙', metaSemanal: 5, registros: {} },
]

/** Chave 'yyyy-mm-dd' a partir de uma data local. */
export function chaveData(data: Date): string {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

/** Últimas `n` chaves de data terminando em `hoje` (inclusive), antigas → recentes. */
export function ultimosDias(hoje: Date, n: number): string[] {
  const dias: string[] = []
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - i)
    dias.push(chaveData(d))
  }
  return dias
}

/** Alterna o registro de um dia (sem mutar o hábito original). */
export function alternarRegistro(habito: Habito, chave: string): Habito {
  const registros = { ...habito.registros }
  if (registros[chave]) delete registros[chave]
  else registros[chave] = true
  return { ...habito, registros }
}

export function alternarEm(
  habitos: Habito[],
  id: string,
  chave: string,
): Habito[] {
  return habitos.map((h) => (h.id === id ? alternarRegistro(h, chave) : h))
}

/** Quantidade de dias marcados dentro da janela de datas informada. */
export function frequenciaNaJanela(habito: Habito, janela: string[]): number {
  return janela.filter((chave) => habito.registros[chave]).length
}

/** Percentual (0–100) da meta semanal atingido na janela. */
export function percentualMeta(habito: Habito, janela: string[]): number {
  if (habito.metaSemanal <= 0) return 0
  const feito = frequenciaNaJanela(habito, janela)
  return Math.min(100, Math.round((feito / habito.metaSemanal) * 100))
}

/**
 * Sequência atual: dias consecutivos marcados terminando hoje.
 * Se hoje ainda não foi marcado, conta a partir de ontem (a sequência não quebra antes do fim do dia).
 */
export function sequenciaAtual(habito: Habito, hoje: Date): number {
  let sequencia = 0
  const cursor = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  if (!habito.registros[chaveData(cursor)]) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (habito.registros[chaveData(cursor)]) {
    sequencia += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return sequencia
}

/** Adiciona um hábito personalizado (ignora nome vazio). */
export function adicionarHabito(
  habitos: Habito[],
  nome: string,
  icone: string,
  metaSemanal: number,
  id: string,
): Habito[] {
  const limpo = nome.trim()
  if (!limpo) return habitos
  const meta = Math.min(7, Math.max(1, Math.round(metaSemanal) || 1))
  return [...habitos, { id, nome: limpo, icone: icone.trim() || '⭐', metaSemanal: meta, registros: {} }]
}

export function removerHabito(habitos: Habito[], id: string): Habito[] {
  return habitos.filter((h) => h.id !== id)
}

/** Resumo geral da semana: marcados ÷ total possível de células. */
export function resumoSemana(habitos: Habito[], janela: string[]): { marcados: number; possiveis: number } {
  const possiveis = habitos.length * janela.length
  const marcados = habitos.reduce((soma, h) => soma + frequenciaNaJanela(h, janela), 0)
  return { marcados, possiveis }
}

function dataDaChave(chave: string): Date {
  const [ano, mes, dia] = chave.split('-').map(Number)
  return new Date(ano, (mes ?? 1) - 1, dia ?? 1)
}

/** Maior sequência de dias consecutivos já registrada no histórico do hábito. */
export function maiorSequencia(habito: Habito): number {
  const chaves = Object.keys(habito.registros).sort()
  let maior = 0
  let atual = 0
  let anterior = ''
  for (const chave of chaves) {
    if (anterior) {
      const esperada = dataDaChave(anterior)
      esperada.setDate(esperada.getDate() + 1)
      atual = chaveData(esperada) === chave ? atual + 1 : 1
    } else {
      atual = 1
    }
    maior = Math.max(maior, atual)
    anterior = chave
  }
  return maior
}

/** Altera a meta semanal de um hábito (limitada a 1–7), sem mutar a lista. */
export function definirMeta(habitos: Habito[], id: string, meta: number): Habito[] {
  const limitada = Math.min(7, Math.max(1, Math.round(meta) || 1))
  return habitos.map((h) => (h.id === id ? { ...h, metaSemanal: limitada } : h))
}

/** Marca o dia informado em todos os hábitos (ex.: "marquei tudo hoje"). */
export function marcarDiaEmTodos(habitos: Habito[], chave: string): Habito[] {
  return habitos.map((h) =>
    h.registros[chave] ? h : { ...h, registros: { ...h.registros, [chave]: true as const } },
  )
}

/** Todas as chaves do mês da data informada ('yyyy-mm-dd'), do dia 1 ao último dia. */
export function diasDoMes(data: Date): string[] {
  const ano = data.getFullYear()
  const mes = data.getMonth()
  const ultimoDia = new Date(ano, mes + 1, 0).getDate()
  return Array.from({ length: ultimoDia }, (_, i) => chaveData(new Date(ano, mes, i + 1)))
}

export interface ContagemDia {
  chave: string
  /** Quantos hábitos foram marcados nesse dia */
  total: number
}

/** Quantos hábitos foram marcados em cada dia informado (para o heatmap mensal). */
export function contagemPorDia(habitos: Habito[], dias: string[]): ContagemDia[] {
  return dias.map((chave) => ({
    chave,
    total: habitos.filter((h) => h.registros[chave]).length,
  }))
}

/** Nível de intensidade 0–4 de um dia no heatmap, conforme a fração de hábitos marcados. */
export function nivelIntensidade(total: number, maximo: number): 0 | 1 | 2 | 3 | 4 {
  if (maximo <= 0 || total <= 0) return 0
  const fracao = total / maximo
  if (fracao < 0.25) return 1
  if (fracao < 0.5) return 2
  if (fracao < 0.75) return 3
  return 4
}

/** Texto de resumo da semana, pronto para copiar e colar onde quiser. */
export function textoResumoSemana(habitos: Habito[], janela: string[], hoje: Date): string {
  const linhas = ['🌱 Hábitos da Semana (M-1000)']
  for (const habito of habitos) {
    const feitos = frequenciaNaJanela(habito, janela)
    const pct = percentualMeta(habito, janela)
    linhas.push(
      `${habito.icone} ${habito.nome}: ${feitos}/${habito.metaSemanal} (${pct}%) · sequência ${sequenciaAtual(habito, hoje)} dia(s)`,
    )
  }
  const resumo = resumoSemana(habitos, janela)
  const pctGeral = resumo.possiveis === 0 ? 0 : Math.round((resumo.marcados / resumo.possiveis) * 100)
  linhas.push(`Total: ${resumo.marcados}/${resumo.possiveis} (${pctGeral}%)`)
  return linhas.join('\n')
}

/** Remove as marcações dos dias da janela (limpa a semana sem apagar o histórico). */
export function limparJanela(habitos: Habito[], janela: string[]): Habito[] {
  const dias = new Set(janela)
  return habitos.map((h) => ({
    ...h,
    registros: Object.fromEntries(
      Object.entries(h.registros).filter(([chave]) => !dias.has(chave)),
    ) as Record<string, true>,
  }))
}
