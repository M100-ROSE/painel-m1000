export type Tema = 'claro' | 'escuro'

export const CHAVE_TEMA = 'painel-m1000-tema'

type ArmazenamentoTema = Pick<Storage, 'getItem' | 'setItem'>

/** Elemento mínimo onde a classe `dark` é aplicada (o `<html>` no navegador). */
export interface AlvoTema {
  classList: {
    toggle(token: string, force?: boolean): boolean
  }
}

function armazenamentoPadrao(): ArmazenamentoTema | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function prefereEscuroPadrao(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    )
  } catch {
    return false
  }
}

function alvoPadrao(): AlvoTema | null {
  try {
    return typeof document === 'undefined' ? null : document.documentElement
  } catch {
    return null
  }
}

function ehTema(valor: string | null | undefined): valor is Tema {
  return valor === 'claro' || valor === 'escuro'
}

/**
 * Tema inicial: o valor persistido vence; na primeira visita (sem valor
 * salvo), respeita `prefers-color-scheme`.
 */
export function resolverTemaInicial(
  armazenado: string | null | undefined,
  prefereEscuro: boolean,
): Tema {
  if (ehTema(armazenado)) return armazenado
  return prefereEscuro ? 'escuro' : 'claro'
}

/** Lê o tema persistido (fallback: preferência do sistema). */
export function lerTema(
  armazenamento: ArmazenamentoTema | null = armazenamentoPadrao(),
  prefereEscuro: boolean = prefereEscuroPadrao(),
): Tema {
  try {
    return resolverTemaInicial(armazenamento?.getItem(CHAVE_TEMA) ?? null, prefereEscuro)
  } catch {
    return resolverTemaInicial(null, prefereEscuro)
  }
}

/** Persiste o tema escolhido; retorna false se o armazenamento estiver indisponível. */
export function salvarTema(
  tema: Tema,
  armazenamento: ArmazenamentoTema | null = armazenamentoPadrao(),
): boolean {
  try {
    armazenamento?.setItem(CHAVE_TEMA, tema)
    return armazenamento !== null
  } catch {
    return false
  }
}

/** Aplica (ou remove) a classe `dark` no elemento alvo. Retorna o tema aplicado. */
export function aplicarTema(
  tema: Tema,
  alvo: AlvoTema | null | undefined = alvoPadrao(),
): Tema {
  alvo?.classList.toggle('dark', tema === 'escuro')
  return tema
}

/** Alterna claro ↔ escuro: persiste a escolha, aplica a classe e retorna o novo tema. */
export function alternarTema(
  atual: Tema,
  armazenamento: ArmazenamentoTema | null = armazenamentoPadrao(),
  alvo: AlvoTema | null | undefined = alvoPadrao(),
): Tema {
  const proximo: Tema = atual === 'escuro' ? 'claro' : 'escuro'
  salvarTema(proximo, armazenamento)
  aplicarTema(proximo, alvo)
  return proximo
}
