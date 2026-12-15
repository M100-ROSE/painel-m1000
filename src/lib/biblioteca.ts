import { chaveData } from './habitos'

export interface Livro {
  id: string
  titulo: string
  autor: string
  ano: number | null
  genero: string
  paginas: number
  lido: boolean
  /** 0 = sem nota, 1–5 = avaliação */
  nota: number
  favorito: boolean
  /** Para quem foi emprestado (null = está na estante) */
  emprestadoPara: string | null
  /** Data prevista de devolução 'yyyy-mm-dd' */
  emprestimoAte: string | null
}

export interface NovoLivro {
  titulo: string
  autor: string
  ano?: number | null
  genero?: string
  paginas?: number
  nota?: number
  favorito?: boolean
}

function limitarNota(nota: number): number {
  return Math.min(5, Math.max(0, Math.round(nota) || 0))
}

export function criarLivro(entrada: NovoLivro, id: string): Livro {
  return {
    id,
    titulo: entrada.titulo.trim(),
    autor: entrada.autor.trim(),
    ano: entrada.ano ?? null,
    genero: (entrada.genero ?? '').trim(),
    paginas: Math.max(0, Math.round(entrada.paginas ?? 0) || 0),
    lido: false,
    nota: limitarNota(entrada.nota ?? 0),
    favorito: entrada.favorito ?? false,
    emprestadoPara: null,
    emprestimoAte: null,
  }
}

/** Adiciona um livro (exige título e autor). */
export function adicionarLivro(livros: Livro[], entrada: NovoLivro, id: string): Livro[] {
  if (!entrada.titulo.trim() || !entrada.autor.trim()) return livros
  return [criarLivro(entrada, id), ...livros]
}

export function atualizarLivro(livros: Livro[], id: string, entrada: Partial<NovoLivro>): Livro[] {
  return livros.map((l) => {
    if (l.id !== id) return l
    return {
      ...l,
      ...(entrada.titulo !== undefined ? { titulo: entrada.titulo.trim() || l.titulo } : {}),
      ...(entrada.autor !== undefined ? { autor: entrada.autor.trim() || l.autor } : {}),
      ...(entrada.ano !== undefined ? { ano: entrada.ano } : {}),
      ...(entrada.genero !== undefined ? { genero: entrada.genero.trim() } : {}),
      ...(entrada.paginas !== undefined ? { paginas: Math.max(0, Math.round(entrada.paginas) || 0) } : {}),
      ...(entrada.nota !== undefined ? { nota: limitarNota(entrada.nota) } : {}),
      ...(entrada.favorito !== undefined ? { favorito: entrada.favorito } : {}),
    }
  })
}

/** Livro emprestado não pode sair da estante: a lista volta inalterada. */
export function removerLivro(livros: Livro[], id: string): Livro[] {
  const alvo = livros.find((l) => l.id === id)
  if (!alvo || alvo.emprestadoPara !== null) return livros
  return livros.filter((l) => l.id !== id)
}

export function alternarFavorito(livros: Livro[], id: string): Livro[] {
  return livros.map((l) => (l.id === id ? { ...l, favorito: !l.favorito } : l))
}

/** Marca como lido/não lido; ao desmarcar, a nota volta a 0. */
export function alternarLido(livros: Livro[], id: string): Livro[] {
  return livros.map((l) =>
    l.id === id ? { ...l, lido: !l.lido, nota: !l.lido ? l.nota : 0 } : l,
  )
}

export function definirNota(livros: Livro[], id: string, nota: number): Livro[] {
  return atualizarLivro(livros, id, { nota })
}

/** Empresta um livro por `dias` a partir de hoje (ignora se já emprestado). */
export function emprestarLivro(
  livros: Livro[],
  id: string,
  pessoa: string,
  dias: number,
  hoje = new Date(),
): Livro[] {
  const nome = pessoa.trim()
  if (!nome) return livros
  const prazo = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + Math.max(1, Math.round(dias) || 1))
  return livros.map((l) =>
    l.id === id && l.emprestadoPara === null
      ? { ...l, emprestadoPara: nome, emprestimoAte: chaveData(prazo) }
      : l,
  )
}

export function devolverLivro(livros: Livro[], id: string): Livro[] {
  return livros.map((l) =>
    l.id === id ? { ...l, emprestadoPara: null, emprestimoAte: null } : l,
  )
}

export function livroAtrasado(livro: Livro, hojeChave: string): boolean {
  return livro.emprestadoPara !== null && livro.emprestimoAte !== null && livro.emprestimoAte < hojeChave
}

export interface FiltrosLivros {
  busca?: string
  genero?: string
  lido?: 'todos' | 'lidos' | 'nao-lidos'
  favorito?: boolean
  emprestados?: boolean
  atrasados?: boolean
  hojeChave: string
}

export function filtrarLivros(livros: Livro[], filtros: FiltrosLivros): Livro[] {
  const busca = (filtros.busca ?? '').trim().toLowerCase()
  return livros.filter((l) => {
    if (filtros.genero && l.genero !== filtros.genero) return false
    if (filtros.lido === 'lidos' && !l.lido) return false
    if (filtros.lido === 'nao-lidos' && l.lido) return false
    if (filtros.favorito && !l.favorito) return false
    if (filtros.emprestados && l.emprestadoPara === null) return false
    if (filtros.atrasados && !livroAtrasado(l, filtros.hojeChave)) return false
    if (busca && !`${l.titulo} ${l.autor}`.toLowerCase().includes(busca)) return false
    return true
  })
}

export function generosUnicos(livros: Livro[]): string[] {
  return [...new Set(livros.map((l) => l.genero).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  )
}

export interface EstatisticasLivros {
  total: number
  lidos: number
  naoLidos: number
  favoritos: number
  emprestados: number
  atrasados: number
  paginasLidas: number
  notaMedia: number
}

export function estatisticasLivros(livros: Livro[], hojeChave: string): EstatisticasLivros {
  const avaliados = livros.filter((l) => l.nota > 0)
  return {
    total: livros.length,
    lidos: livros.filter((l) => l.lido).length,
    naoLidos: livros.filter((l) => !l.lido).length,
    favoritos: livros.filter((l) => l.favorito).length,
    emprestados: livros.filter((l) => l.emprestadoPara !== null).length,
    atrasados: livros.filter((l) => livroAtrasado(l, hojeChave)).length,
    paginasLidas: livros.filter((l) => l.lido).reduce((soma, l) => soma + l.paginas, 0),
    notaMedia:
      avaliados.length === 0
        ? 0
        : Math.round((avaliados.reduce((soma, l) => soma + l.nota, 0) / avaliados.length) * 100) / 100,
  }
}

export interface ProgressoMeta {
  meta: number
  lidos: number
  restantes: number
  percentual: number
}

export function progressoMetaLeitura(livros: Livro[], meta: number): ProgressoMeta {
  const lidos = livros.filter((l) => l.lido).length
  return {
    meta,
    lidos,
    restantes: Math.max(0, meta - lidos),
    percentual: meta <= 0 ? 0 : Math.round((lidos / meta) * 1000) / 10,
  }
}
