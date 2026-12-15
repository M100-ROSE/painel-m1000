import { chaveData, ultimosDias } from './habitos'

export interface SessaoFoco {
  id: string
  /** 'yyyy-mm-dd' */
  data: string
  minutos: number
  rotulo: string
  concluidaEm: string
}

export interface NovaSessaoFoco {
  data: string
  minutos: number
  rotulo?: string
}

export function criarSessao(entrada: NovaSessaoFoco, id: string): SessaoFoco {
  return {
    id,
    data: entrada.data,
    minutos: Math.max(1, Math.round(entrada.minutos) || 0),
    rotulo: entrada.rotulo?.trim() || 'Sessão de foco',
    concluidaEm: new Date().toISOString(),
  }
}

/** Registra uma sessão concluída (ignora minutos ≤ 0 ou data vazia). */
export function registrarSessao(sessoes: SessaoFoco[], entrada: NovaSessaoFoco, id: string): SessaoFoco[] {
  if (!entrada.data || entrada.minutos <= 0) return sessoes
  return [criarSessao(entrada, id), ...sessoes]
}

export function removerSessao(sessoes: SessaoFoco[], id: string): SessaoFoco[] {
  return sessoes.filter((s) => s.id !== id)
}

export function totalMinutos(sessoes: SessaoFoco[], dias: readonly string[]): number {
  const conjunto = new Set(dias)
  return sessoes.filter((s) => conjunto.has(s.data)).reduce((soma, s) => soma + s.minutos, 0)
}

export interface MinutosDia {
  chave: string
  minutos: number
}

/** Minutos de foco em cada dia da lista (para gráficos de barras). */
export function minutosPorDia(sessoes: SessaoFoco[], dias: readonly string[]): MinutosDia[] {
  return dias.map((chave) => ({
    chave,
    minutos: sessoes.filter((s) => s.data === chave).reduce((soma, s) => soma + s.minutos, 0),
  }))
}

/** Dias distintos com foco, em ordem crescente. */
export function diasComFoco(sessoes: SessaoFoco[]): string[] {
  return [...new Set(sessoes.map((s) => s.data))].sort()
}

/**
 * Sequência atual de dias com foco terminando hoje (ou ontem, se hoje
 * ainda não teve sessão — a sequência só quebra ao fim do dia).
 */
export function sequenciaFocoAtual(sessoes: SessaoFoco[], hoje = new Date()): number {
  const dias = new Set(diasComFoco(sessoes))
  const cursor = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  if (!dias.has(chaveData(cursor))) cursor.setDate(cursor.getDate() - 1)
  let sequencia = 0
  while (dias.has(chaveData(cursor))) {
    sequencia += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return sequencia
}

export interface ResumoFoco {
  minutosHoje: number
  minutosSemana: number
  sessoesSemana: number
  diasAtivosSemana: number
  sequenciaDias: number
  totalSessoes: number
}

export function resumoFoco(sessoes: SessaoFoco[], hoje = new Date()): ResumoFoco {
  const semana = ultimosDias(hoje, 7)
  const conjunto = new Set(semana)
  const daSemana = sessoes.filter((s) => conjunto.has(s.data))
  return {
    minutosHoje: totalMinutos(sessoes, [chaveData(hoje)]),
    minutosSemana: daSemana.reduce((soma, s) => soma + s.minutos, 0),
    sessoesSemana: daSemana.length,
    diasAtivosSemana: new Set(daSemana.map((s) => s.data)).size,
    sequenciaDias: sequenciaFocoAtual(sessoes, hoje),
    totalSessoes: sessoes.length,
  }
}

/** "25min", "1h", "1h 20min"… */
export function formatarDuracao(minutos: number): string {
  const total = Math.max(0, Math.round(minutos))
  if (total < 60) return `${total}min`
  const horas = Math.floor(total / 60)
  const resto = total % 60
  return resto === 0 ? `${horas}h` : `${horas}h ${resto}min`
}

function campoCsv(valor: string | number): string {
  const texto = String(valor)
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

/** CSV (separador ;) das sessões, pronto para abrir no Excel/Sheets. */
export function exportarCsvSessoes(sessoes: SessaoFoco[]): string {
  const linhas = ['data;rotulo;minutos;duracao;concluidaEm']
  const ordenadas = [...sessoes].sort((a, b) => a.data.localeCompare(b.data))
  for (const sessao of ordenadas) {
    linhas.push(
      [
        sessao.data,
        campoCsv(sessao.rotulo),
        sessao.minutos,
        campoCsv(formatarDuracao(sessao.minutos)),
        campoCsv(sessao.concluidaEm),
      ].join(';'),
    )
  }
  return `\uFEFF${linhas.join('\n')}`
}
