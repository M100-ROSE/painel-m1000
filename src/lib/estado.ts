import { HABITOS_INICIAIS, chaveData, ultimosDias, type Habito } from './habitos'
import type { Prioridade, StatusTarefa, Tarefa } from './tarefas'
import type { Transacao } from './financas'
import type { Livro } from './biblioteca'
import type { SessaoFoco } from './foco'

export const CHAVE_DADOS = 'painel-m1000-v1'

export interface DadosPainel {
  versao: 1
  tarefas: Tarefa[]
  transacoes: Transacao[]
  livros: Livro[]
  habitos: Habito[]
  sessoesFoco: SessaoFoco[]
  metaLeitura: number
  metaFocoMinutos: number
}

type Armazenamento = Pick<Storage, 'getItem' | 'setItem'>

function armazenamentoPadrao(): Armazenamento | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** ID único simples para novos registros da UI. */
export function novoId(prefixo: string): string {
  return `${prefixo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function transacao(
  id: string,
  descricao: string,
  tipo: Transacao['tipo'],
  valorCentavos: number,
  categoria: string,
  data: string,
): Transacao {
  return { id, descricao, tipo, valorCentavos, categoria, data }
}

/** Conjunto inicial de demonstração, com datas relativas ao dia atual. */
export function dadosIniciais(hoje = new Date()): DadosPainel {
  const chaveHoje = chaveData(hoje)
  const semana = ultimosDias(hoje, 7)
  const mesChave = chaveHoje.slice(0, 7)
  const dia = (n: number) => `${mesChave}-${String(Math.min(28, Math.max(1, n))).padStart(2, '0')}`

  const habitos = HABITOS_INICIAIS.map((habito, indice) => {
    const registros: Record<string, true> = {}
    if (indice < 3) {
      registros[semana[6]!] = true
      registros[semana[5]!] = true
    }
    if (indice === 0 || indice === 2) registros[semana[4]!] = true
    if (indice === 4) registros[semana[5]!] = true
    return { ...habito, registros }
  })

  const livros: Livro[] = [
    {
      id: 'livro-dom-casmurro', titulo: 'Dom Casmurro', autor: 'Machado de Assis', ano: 1899,
      genero: 'romance', paginas: 256, lido: true, nota: 5, favorito: true,
      emprestadoPara: null, emprestimoAte: null,
    },
    {
      id: 'livro-1984', titulo: '1984', autor: 'George Orwell', ano: 1949,
      genero: 'distopia', paginas: 328, lido: true, nota: 4, favorito: false,
      emprestadoPara: null, emprestimoAte: null,
    },
    {
      id: 'livro-duna', titulo: 'Duna', autor: 'Frank Herbert', ano: 1965,
      genero: 'ficção', paginas: 680, lido: false, nota: 0, favorito: true,
      emprestadoPara: 'Ana', emprestimoAte: dia(hoje.getDate() - 2),
    },
    {
      id: 'livro-sapiens', titulo: 'Sapiens', autor: 'Yuval Noah Harari', ano: 2011,
      genero: 'história', paginas: 464, lido: false, nota: 0, favorito: false,
      emprestadoPara: null, emprestimoAte: null,
    },
  ]

  const tarefas: Tarefa[] = [
    {
      id: 'tarefa-fisica', titulo: 'Revisar fórmulas de física', descricao: 'Listas do capítulo 4',
      status: 'fazendo', prioridade: 'Alta', dataLimite: chaveHoje,
      etiquetas: ['estudo', 'prova'], criadaEm: hoje.toISOString(),
    },
    {
      id: 'tarefa-projeto', titulo: 'Publicar painel-m1000', descricao: 'README, testes e GitHub Pages',
      status: 'pendente', prioridade: 'Media', dataLimite: null,
      etiquetas: ['projeto', 'codigo'], criadaEm: hoje.toISOString(),
    },
    {
      id: 'tarefa-livro', titulo: 'Terminar capítulo de Duna', descricao: '',
      status: 'pendente', prioridade: 'Baixa', dataLimite: dia(hoje.getDate() + 2),
      etiquetas: ['leitura'], criadaEm: hoje.toISOString(),
    },
  ]

  const transacoes: Transacao[] = [
    transacao('tx-mesada', 'Mesada / trabalho', 'entrada', 50000, 'trabalho', dia(5)),
    transacao('tx-mercado', 'Mercado da semana', 'saida', 18740, 'mercado', dia(10)),
    transacao('tx-transporte', 'Transporte', 'saida', 6400, 'transporte', dia(12)),
    transacao('tx-livro', 'Livro novo', 'saida', 4990, 'livros', dia(15)),
  ]

  return {
    versao: 1,
    tarefas,
    transacoes,
    livros,
    habitos,
    sessoesFoco: [
      {
        id: 'foco-exemplo-1', data: chaveHoje, minutos: 25, rotulo: 'Pomodoro — física',
        concluidaEm: hoje.toISOString(),
      },
      {
        id: 'foco-exemplo-2', data: semana[5]!, minutos: 50, rotulo: 'Projeto painel',
        concluidaEm: hoje.toISOString(),
      },
    ],
    metaLeitura: 12,
    metaFocoMinutos: 60,
  }
}

function listaOu<T>(valor: unknown, reserva: T[]): T[] {
  return Array.isArray(valor) ? (valor as T[]) : reserva
}

/** Normaliza dados vindos do armazenamento/importação, completando campos novos. */
export function normalizarDados(bruto: unknown, hoje = new Date()): DadosPainel {
  const padrao = dadosIniciais(hoje)
  if (!bruto || typeof bruto !== 'object') return padrao
  const dados = bruto as Partial<DadosPainel>
  return {
    versao: 1,
    tarefas: listaOu(dados.tarefas, padrao.tarefas).map((t) => ({
      id: t.id,
      titulo: t.titulo,
      descricao: t.descricao ?? '',
      status: (t.status ?? 'pendente') as StatusTarefa,
      prioridade: (t.prioridade ?? 'Media') as Prioridade,
      dataLimite: t.dataLimite ?? null,
      etiquetas: t.etiquetas ?? [],
      criadaEm: t.criadaEm ?? new Date().toISOString(),
    })),
    transacoes: listaOu(dados.transacoes, padrao.transacoes),
    livros: listaOu(dados.livros, padrao.livros).map((l) => ({
      id: l.id,
      titulo: l.titulo,
      autor: l.autor,
      ano: l.ano ?? null,
      genero: l.genero ?? '',
      paginas: l.paginas ?? 0,
      lido: l.lido ?? false,
      nota: l.nota ?? 0,
      favorito: l.favorito ?? false,
      emprestadoPara: l.emprestadoPara ?? null,
      emprestimoAte: l.emprestimoAte ?? null,
    })),
    habitos: listaOu(dados.habitos, padrao.habitos),
    sessoesFoco: listaOu(dados.sessoesFoco, padrao.sessoesFoco),
    metaLeitura:
      typeof dados.metaLeitura === 'number' && dados.metaLeitura >= 1 ? dados.metaLeitura : padrao.metaLeitura,
    metaFocoMinutos:
      typeof dados.metaFocoMinutos === 'number' && dados.metaFocoMinutos >= 1
        ? dados.metaFocoMinutos
        : padrao.metaFocoMinutos,
  }
}

/** Carrega os dados do painel (fallback: conjunto inicial válido). */
export function carregarDados(armazenamento: Armazenamento | null = armazenamentoPadrao()): DadosPainel {
  try {
    const bruto = armazenamento?.getItem(CHAVE_DADOS)
    if (!bruto) return dadosIniciais()
    return normalizarDados(JSON.parse(bruto) as unknown)
  } catch {
    return dadosIniciais()
  }
}

/** Persiste os dados; retorna false se o armazenamento estiver indisponível. */
export function salvarDados(
  dados: DadosPainel,
  armazenamento: Armazenamento | null = armazenamentoPadrao(),
): boolean {
  try {
    armazenamento?.setItem(CHAVE_DADOS, JSON.stringify(dados))
    return armazenamento !== null
  } catch {
    return false
  }
}

/** Texto JSON formatado para exportar/backup. */
export function exportarDados(dados: DadosPainel): string {
  return JSON.stringify(dados, null, 2)
}

/** Importa um backup JSON; retorna null se o texto for inválido. */
export function importarDados(texto: string): DadosPainel | null {
  try {
    const dados = JSON.parse(texto) as Partial<DadosPainel>
    if (!dados || typeof dados !== 'object') return null
    if (!Array.isArray(dados.tarefas) && !Array.isArray(dados.habitos)) return null
    return normalizarDados(dados)
  } catch {
    return null
  }
}
