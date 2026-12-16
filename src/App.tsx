import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  carregarDados,
  dadosIniciais,
  exportarDados,
  importarDados,
  novoId,
  salvarDados,
  type DadosPainel,
} from './lib/estado'
import {
  adicionarTarefa,
  alternarConclusao,
  apagarConcluidas,
  concluirTodasTarefas,
  etiquetasDeTexto,
  filtrarTarefas,
  moverTarefa,
  ordenarTarefas,
  removerTarefa,
  resumoTarefas,
  tarefaVencida,
  type Prioridade,
  type StatusTarefa,
} from './lib/tarefas'
import {
  adicionarTransacao,
  atualizarTransacao,
  categoriasUnicas,
  despesasPorCategoria,
  filtrarTransacoes,
  formatarReais,
  reaisParaCentavos,
  removerTransacao,
  resumoFinancas,
  type DespesasPorCategoria,
  type NovaTransacao,
  type TipoTransacao,
} from './lib/financas'
import { alternarTema, aplicarTema, lerTema, type Tema } from './lib/tema'
import {
  adicionarLivro,
  alternarFavorito,
  alternarLido,
  definirNota,
  devolverLivro,
  emprestarLivro,
  estatisticasLivros,
  filtrarLivros,
  generosUnicos,
  livroAtrasado,
  progressoMetaLeitura,
  removerLivro,
  type Livro,
} from './lib/biblioteca'
import {
  exportarCsvSessoes,
  formatarDuracao,
  minutosPorDia,
  registrarSessao,
  removerSessao,
  resumoFoco,
} from './lib/foco'
import {
  adicionarHabito,
  alternarEm,
  chaveData,
  contagemPorDia,
  definirMeta,
  diasDoMes,
  frequenciaNaJanela,
  limparJanela,
  maiorSequencia,
  marcarDiaEmTodos,
  nivelIntensidade,
  percentualMeta,
  removerHabito,
  resumoSemana,
  sequenciaAtual,
  textoResumoSemana,
  ultimosDias,
} from './lib/habitos'

const ABAS = [
  { id: 'visao', rotulo: '🏠 Visão geral' },
  { id: 'tarefas', rotulo: '✅ Tarefas' },
  { id: 'foco', rotulo: '🍅 Foco' },
  { id: 'habitos', rotulo: '🌱 Hábitos' },
  { id: 'biblioteca', rotulo: '📚 Biblioteca' },
  { id: 'financas', rotulo: '💰 Finanças' },
] as const
type Aba = (typeof ABAS)[number]['id']

const campo =
  'w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-teal-500'
const rotulo = 'block text-xs font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400 mb-1'
const botaoTeal =
  'rounded-lg bg-teal-500 px-4 py-2 text-sm font-bold text-neutral-950 transition hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-40'
const botaoNeutro =
  'rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 px-3 py-1.5 text-sm transition hover:bg-neutral-200 dark:hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40'
const cartao = 'rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-4 shadow-lg shadow-black/10 dark:shadow-black/20 sm:p-5'
const COLUNAS_KANBAN: { status: StatusTarefa; titulo: string }[] = [
  { status: 'pendente', titulo: '📌 Pendentes' },
  { status: 'fazendo', titulo: '🚧 Fazendo' },
  { status: 'concluida', titulo: '🎉 Concluídas' },
]
const CORES_PRIORIDADE: Record<Prioridade, string> = {
  Alta: 'bg-red-500/20 text-red-600 dark:text-red-300 border-red-500/40',
  Media: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
  Baixa: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/40',
}
const CORES_HEATMAP = ['bg-neutral-100 dark:bg-neutral-800', 'bg-emerald-900', 'bg-emerald-700', 'bg-emerald-500', 'bg-emerald-300']

function formatarData(chave: string): string {
  const [ano, mes, dia] = chave.split('-')
  return `${dia}/${mes}/${ano}`
}

function formatarTempo(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function baixarArquivo(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.click()
  URL.revokeObjectURL(url)
}

function CartaoStat({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <div className={cartao}>
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">{titulo}</p>
      <p className="mt-1 text-2xl font-extrabold">{valor}</p>
      {detalhe && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{detalhe}</p>}
    </div>
  )
}

function formatarPercentual(valor: number): string {
  return `${valor.toFixed(1).replace('.', ',')}%`
}

/**
 * Barras horizontais de despesas por categoria (proporção = participação
 * no total). Largura escalada pela maior categoria; valores vêm de
 * `despesasPorCategoria` — nenhuma quantia é digitada aqui.
 */
function GraficoDespesasPorCategoria({
  despesas,
  descricaoPeriodo,
}: {
  despesas: DespesasPorCategoria
  descricaoPeriodo: string
}) {
  const { categorias, totalCentavos } = despesas
  const maior = Math.max(1, ...categorias.map((c) => c.valorCentavos))
  const resumo =
    categorias.length === 0
      ? 'Nenhuma despesa no período.'
      : categorias
          .map((c) => `${c.categoria}: ${formatarReais(c.valorCentavos)} (${formatarPercentual(c.percentual)})`)
          .join('; ')
  return (
    <section className={cartao}>
      <h2 className="font-bold">💸 Despesas por categoria</h2>
      <p className="mb-3 mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
        {descricaoPeriodo} · total em despesas: <strong>{formatarReais(totalCentavos)}</strong>
      </p>
      {categorias.length === 0 ? (
        <p role="status" className="text-sm text-neutral-600 dark:text-neutral-400">
          Nenhuma despesa neste período. 💸
        </p>
      ) : (
        <>
          <div className="grid gap-3" role="img" aria-label={`Gráfico de barras de despesas por categoria. ${resumo}`}>
            <ul aria-hidden="true" className="grid gap-3">
              {categorias.map((c) => (
                <li key={c.categoria}>
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{c.categoria}</span>
                    <span className="text-neutral-600 dark:text-neutral-400">
                      {formatarReais(c.valorCentavos)} · {formatarPercentual(c.percentual)}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
                    <div
                      className="h-full rounded-full bg-red-500 transition-all dark:bg-red-400"
                      style={{ width: `${(c.valorCentavos / maior) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <table className="sr-only">
            <caption>Despesas por categoria — {descricaoPeriodo}</caption>
            <thead>
              <tr>
                <th scope="col">Categoria</th>
                <th scope="col">Despesa</th>
                <th scope="col">Proporção do total</th>
              </tr>
            </thead>
            <tbody>
              {categorias.map((c) => (
                <tr key={c.categoria}>
                  <th scope="row">{c.categoria}</th>
                  <td>{formatarReais(c.valorCentavos)}</td>
                  <td>{formatarPercentual(c.percentual)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td>{formatarReais(totalCentavos)}</td>
                <td>100,0%</td>
              </tr>
            </tfoot>
          </table>
        </>
      )}
    </section>
  )
}

function Barra({ percentual, classe }: { percentual: number; classe: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800">
      <div
        className={`h-full rounded-full transition-all ${classe}`}
        style={{ width: `${Math.min(100, Math.max(0, percentual))}%` }}
      />
    </div>
  )
}

interface LivroCardProps {
  livro: Livro
  hojeChave: string
  onFavorito: (id: string) => void
  onLido: (id: string) => void
  onNota: (id: string, nota: number) => void
  onEmprestar: (id: string, pessoa: string, dias: number) => void
  onDevolver: (id: string) => void
  onRemover: (id: string) => void
}

function LivroCard({ livro, hojeChave, onFavorito, onLido, onNota, onEmprestar, onDevolver, onRemover }: LivroCardProps) {
  const [pessoa, setPessoa] = useState('')
  const [dias, setDias] = useState('14')
  const atrasado = livroAtrasado(livro, hojeChave)
  return (
    <article className={`${cartao} flex flex-col gap-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-bold leading-snug">{livro.titulo}</h4>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {livro.autor}
            {livro.ano ? ` · ${livro.ano}` : ''}
            {livro.genero ? ` · ${livro.genero}` : ''}
            {livro.paginas > 0 ? ` · ${livro.paginas} págs` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onFavorito(livro.id)}
          aria-label={livro.favorito ? 'Remover dos favoritos' : 'Marcar como favorito'}
          className={`text-2xl leading-none ${livro.favorito ? 'text-red-600 dark:text-red-400' : 'text-neutral-400 dark:text-neutral-600 hover:text-red-600 dark:hover:text-red-300'}`}
        >
          {livro.favorito ? '♥' : '♡'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
            livro.lido
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
              : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
          }`}
        >
          {livro.lido ? '✓ Lido' : 'Não lido'}
        </span>
        <div className="flex items-center gap-0.5" aria-label={`Nota ${livro.nota} de 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onNota(livro.id, n)}
              aria-label={`Dar nota ${n}`}
              className={`text-lg leading-none ${n <= livro.nota ? 'text-amber-500 dark:text-amber-400' : 'text-neutral-400 dark:text-neutral-600 hover:text-amber-600 dark:hover:text-amber-300'}`}
            >
              ★
            </button>
          ))}
        </div>
        <button type="button" onClick={() => onLido(livro.id)} className={botaoNeutro}>
          {livro.lido ? 'Desmarcar leitura' : 'Marcar como lido'}
        </button>
      </div>

      {livro.emprestadoPara ? (
        <div
          className={`rounded-lg border p-3 text-sm ${
            atrasado ? 'border-red-500/50 bg-red-500/10' : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800/60'
          }`}
        >
          <p>
            👤 Emprestado para <strong>{livro.emprestadoPara}</strong>
            {livro.emprestimoAte ? ` até ${formatarData(livro.emprestimoAte)}` : ''}
            {atrasado && <span className="ml-2 font-bold text-red-600 dark:text-red-300">⏰ atrasado!</span>}
          </p>
          <button type="button" onClick={() => onDevolver(livro.id)} className={`${botaoNeutro} mt-2`}>
            ↩️ Registrar devolução
          </button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            onEmprestar(livro.id, pessoa, Number(dias))
            setPessoa('')
          }}
        >
          <label className="min-w-36 flex-1">
            <span className={rotulo}>Emprestar para</span>
            <input value={pessoa} onChange={(e) => setPessoa(e.target.value)} placeholder="Nome da pessoa" className={campo} />
          </label>
          <label>
            <span className={rotulo}>Prazo</span>
            <select value={dias} onChange={(e) => setDias(e.target.value)} className={campo} aria-label="Prazo do empréstimo em dias">
              <option value="7">7 dias</option>
              <option value="14">14 dias</option>
              <option value="30">30 dias</option>
            </select>
          </label>
          <button type="submit" disabled={!pessoa.trim()} className={botaoNeutro}>
            📤 Emprestar
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={() => onRemover(livro.id)}
        disabled={livro.emprestadoPara !== null}
        className="self-start text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 disabled:text-neutral-400 dark:disabled:text-neutral-600"
      >
        {livro.emprestadoPara ? 'Emprestado — não pode remover' : '🗑 Remover da biblioteca'}
      </button>
    </article>
  )
}

export default function App() {
  const [dados, setDados] = useState<DadosPainel>(() => carregarDados())
  // Tema: persistido vence; na primeira visita, prefers-color-scheme (lerTema).
  const [tema, setTema] = useState<Tema>(() => lerTema())
  const [aba, setAba] = useState<Aba>('visao')
  const [aviso, setAviso] = useState('')
  const hoje = useMemo(() => new Date(), [])
  const hojeChave = chaveData(hoje)
  const semana = useMemo(() => ultimosDias(hoje, 7), [hoje])

  useEffect(() => {
    salvarDados(dados)
  }, [dados])

  // Garante a classe `dark` no <html> (o script inline do index.html já a
  // aplica antes do React montar, evitando flash de tema).
  useEffect(() => {
    aplicarTema(tema)
  }, [tema])

  function mudarTema() {
    // alternarTema persiste em localStorage e alterna a classe `dark`.
    setTema(alternarTema(tema))
  }

  // ---------------------------------------------------------- tarefas
  const [tituloTarefa, setTituloTarefa] = useState('')
  const [descricaoTarefa, setDescricaoTarefa] = useState('')
  const [prioridadeTarefa, setPrioridadeTarefa] = useState<Prioridade>('Media')
  const [prazoTarefa, setPrazoTarefa] = useState('')
  const [etiquetasTarefa, setEtiquetasTarefa] = useState('')
  const [buscaTarefa, setBuscaTarefa] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<StatusTarefa | 'todas'>('todas')
  const [prioridadeFiltro, setPrioridadeFiltro] = useState<Prioridade | 'todas'>('todas')
  const [tagFiltro, setTagFiltro] = useState('')
  const [soVencidas, setSoVencidas] = useState(false)
  const [ordenacaoTarefas, setOrdenacaoTarefas] = useState<'recentes' | 'prazo' | 'prioridade'>('recentes')

  const resumoT = resumoTarefas(dados.tarefas, hojeChave)
  const tarefasFiltradas = useMemo(
    () =>
      ordenarTarefas(
        filtrarTarefas(dados.tarefas, {
          status: statusFiltro,
          prioridade: prioridadeFiltro,
          busca: buscaTarefa,
          tag: tagFiltro,
          vencidas: soVencidas,
          hojeChave,
        }),
        ordenacaoTarefas,
      ),
    [dados.tarefas, statusFiltro, prioridadeFiltro, buscaTarefa, tagFiltro, soVencidas, hojeChave, ordenacaoTarefas],
  )

  function enviarTarefa(e: FormEvent) {
    e.preventDefault()
    if (!tituloTarefa.trim()) return
    setDados((prev) => ({
      ...prev,
      tarefas: adicionarTarefa(
        prev.tarefas,
        {
          titulo: tituloTarefa,
          descricao: descricaoTarefa,
          prioridade: prioridadeTarefa,
          dataLimite: prazoTarefa || null,
          etiquetas: etiquetasDeTexto(etiquetasTarefa),
        },
        novoId('tarefa'),
      ),
    }))
    setTituloTarefa('')
    setDescricaoTarefa('')
    setPrazoTarefa('')
    setEtiquetasTarefa('')
  }

  // ---------------------------------------------------------- foco
  const [minutosPlanejados, setMinutosPlanejados] = useState(25)
  const [segundosLeft, setSegundosLeft] = useState(25 * 60)
  const [rodando, setRodando] = useState(false)
  const [rotuloTimer, setRotuloTimer] = useState('Estudar')
  const [mensagemFoco, setMensagemFoco] = useState('')
  const fimRef = useRef<number | null>(null)
  const [rotuloManual, setRotuloManual] = useState('')
  const [dataManual, setDataManual] = useState(hojeChave)
  const [minutosManual, setMinutosManual] = useState('25')
  const [metaFocoTexto, setMetaFocoTexto] = useState(String(dados.metaFocoMinutos))

  useEffect(() => {
    setMetaFocoTexto(String(dados.metaFocoMinutos))
  }, [dados.metaFocoMinutos])

  useEffect(() => {
    if (!rodando) return
    const timer = window.setInterval(() => {
      if (fimRef.current === null) return
      const restante = Math.ceil((fimRef.current - Date.now()) / 1000)
      if (restante <= 0) {
        window.clearInterval(timer)
        fimRef.current = null
        setRodando(false)
        setSegundosLeft(minutosPlanejados * 60)
        setDados((prev) => ({
          ...prev,
          sessoesFoco: registrarSessao(
            prev.sessoesFoco,
            { data: chaveData(new Date()), minutos: minutosPlanejados, rotulo: rotuloTimer },
            novoId('foco'),
          ),
        }))
        setMensagemFoco(`🍅 Sessão de ${minutosPlanejados} min concluída e registrada!`)
      } else {
        setSegundosLeft(restante)
      }
    }, 200)
    return () => window.clearInterval(timer)
  }, [rodando, minutosPlanejados, rotuloTimer])

  function iniciarPausarTimer() {
    if (rodando) {
      if (fimRef.current !== null) {
        setSegundosLeft(Math.max(0, Math.ceil((fimRef.current - Date.now()) / 1000)))
      }
      fimRef.current = null
      setRodando(false)
    } else {
      fimRef.current = Date.now() + segundosLeft * 1000
      setRodando(true)
      setMensagemFoco('')
    }
  }

  function concluirTimerAgora() {
    const decorridos = minutosPlanejados * 60 - segundosLeft
    const minutos = Math.max(1, Math.round(decorridos / 60))
    setDados((prev) => ({
      ...prev,
      sessoesFoco: registrarSessao(
        prev.sessoesFoco,
        { data: hojeChave, minutos, rotulo: rotuloTimer },
        novoId('foco'),
      ),
    }))
    fimRef.current = null
    setRodando(false)
    setSegundosLeft(minutosPlanejados * 60)
    setMensagemFoco(`✅ Registrada sessão de ${minutos} min.`)
  }

  function reiniciarTimer() {
    fimRef.current = null
    setRodando(false)
    setSegundosLeft(minutosPlanejados * 60)
    setMensagemFoco('')
  }

  function escolherDuracao(minutos: number) {
    setMinutosPlanejados(minutos)
    reiniciarTimer()
  }

  // ---------------------------------------------------------- hábitos
  const [nomeHabito, setNomeHabito] = useState('')
  const [iconeHabito, setIconeHabito] = useState('⭐')
  const [metaHabito, setMetaHabito] = useState(3)
  const [copiado, setCopiado] = useState(false)
  const resumoHab = resumoSemana(dados.habitos, semana)
  const percentualHab = resumoHab.possiveis === 0 ? 0 : Math.round((resumoHab.marcados / resumoHab.possiveis) * 100)
  const diasMes = useMemo(() => diasDoMes(hoje), [hoje])
  const contagemMes = useMemo(() => contagemPorDia(dados.habitos, diasMes), [dados.habitos, diasMes])

  async function copiarResumoHabitos() {
    try {
      await navigator.clipboard.writeText(textoResumoSemana(dados.habitos, semana, hoje))
      setCopiado(true)
      window.setTimeout(() => setCopiado(false), 2500)
    } catch {
      setAviso('Não foi possível copiar — verifique as permissões do navegador.')
    }
  }

  // ---------------------------------------------------------- biblioteca
  const [tituloLivro, setTituloLivro] = useState('')
  const [autorLivro, setAutorLivro] = useState('')
  const [anoLivro, setAnoLivro] = useState('')
  const [generoLivro, setGeneroLivro] = useState('')
  const [paginasLivro, setPaginasLivro] = useState('')
  const [notaLivro, setNotaLivro] = useState(0)
  const [favoritoLivro, setFavoritoLivro] = useState(false)
  const [buscaLivro, setBuscaLivro] = useState('')
  const [generoFiltro, setGeneroFiltro] = useState('')
  const [lidosFiltro, setLidosFiltro] = useState<'todos' | 'lidos' | 'nao-lidos'>('todos')
  const [soFavoritosLivros, setSoFavoritosLivros] = useState(false)
  const [filtroEmprestimo, setFiltroEmprestimo] = useState<'todos' | 'emprestados' | 'atrasados'>('todos')
  const [ordemLivros, setOrdemLivros] = useState<'titulo' | 'nota' | 'paginas' | 'ano'>('titulo')

  const statsLivros = estatisticasLivros(dados.livros, hojeChave)
  const metaLeitura = progressoMetaLeitura(dados.livros, dados.metaLeitura)
  const livrosFiltrados = useMemo(() => {
    const filtrados = filtrarLivros(dados.livros, {
      busca: buscaLivro,
      genero: generoFiltro || undefined,
      lido: lidosFiltro,
      favorito: soFavoritosLivros,
      emprestados: filtroEmprestimo === 'emprestados',
      atrasados: filtroEmprestimo === 'atrasados',
      hojeChave,
    })
    return [...filtrados].sort((a, b) => {
      if (ordemLivros === 'nota') return b.nota - a.nota || a.titulo.localeCompare(b.titulo, 'pt-BR')
      if (ordemLivros === 'paginas') return b.paginas - a.paginas
      if (ordemLivros === 'ano') return (b.ano ?? 0) - (a.ano ?? 0)
      return a.titulo.localeCompare(b.titulo, 'pt-BR')
    })
  }, [dados.livros, buscaLivro, generoFiltro, lidosFiltro, soFavoritosLivros, filtroEmprestimo, ordemLivros, hojeChave])

  // ---------------------------------------------------------- finanças
  const [descricaoFin, setDescricaoFin] = useState('')
  const [tipoFin, setTipoFin] = useState<TipoTransacao>('saida')
  const [valorFin, setValorFin] = useState('')
  const [categoriaFin, setCategoriaFin] = useState('')
  const [dataFin, setDataFin] = useState(hojeChave)
  const [erroFin, setErroFin] = useState('')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [buscaFin, setBuscaFin] = useState('')
  const [tipoFiltroFin, setTipoFiltroFin] = useState<TipoTransacao | 'todas'>('todas')
  const [categoriaFiltroFin, setCategoriaFiltroFin] = useState('')
  const [mesFiltroFin, setMesFiltroFin] = useState(hojeChave.slice(0, 7))

  const resumoFinMes = resumoFinancas(dados.transacoes, { mes: mesFiltroFin, ate: hoje })
  const resumoFinGeral = resumoFinancas(dados.transacoes, { ate: hoje })
  // Fonte única: cards e gráfico derivam dos mesmos `dados.transacoes`.
  const despesasFinPeriodo = despesasPorCategoria(dados.transacoes, { mes: mesFiltroFin || undefined })
  const transacoesFiltradas = useMemo(
    () =>
      [...filtrarTransacoes(dados.transacoes, {
        tipo: tipoFiltroFin,
        categoria: categoriaFiltroFin || undefined,
        mes: mesFiltroFin || undefined,
        busca: buscaFin,
      })].sort((a, b) => b.data.localeCompare(a.data)),
    [dados.transacoes, tipoFiltroFin, categoriaFiltroFin, mesFiltroFin, buscaFin],
  )

  function enviarTransacao(e: FormEvent) {
    e.preventDefault()
    const centavos = reaisParaCentavos(valorFin)
    if (!descricaoFin.trim() || centavos === null || !dataFin) {
      setErroFin('Informe descrição, um valor válido (ex.: 12,50) e a data.')
      return
    }
    const entrada: NovaTransacao = {
      descricao: descricaoFin,
      tipo: tipoFin,
      valorCentavos: centavos,
      categoria: categoriaFin,
      data: dataFin,
    }
    setErroFin('')
    setDados((prev) => ({
      ...prev,
      transacoes: editandoId
        ? atualizarTransacao(prev.transacoes, editandoId, entrada)
        : adicionarTransacao(prev.transacoes, entrada, novoId('tx')),
    }))
    setDescricaoFin('')
    setValorFin('')
    setCategoriaFin('')
    setEditandoId(null)
  }

  function editarTransacao(tx: { id: string; descricao: string; tipo: TipoTransacao; valorCentavos: number; categoria: string; data: string }) {
    setEditandoId(tx.id)
    setDescricaoFin(tx.descricao)
    setTipoFin(tx.tipo)
    setValorFin((tx.valorCentavos / 100).toFixed(2).replace('.', ','))
    setCategoriaFin(tx.categoria)
    setDataFin(tx.data)
    setAba('financas')
  }

  // ---------------------------------------------------------- derivados da visão geral
  const resumoFocoGeral = resumoFoco(dados.sessoesFoco, hoje)
  const resumoFinAtual = resumoFinancas(dados.transacoes, { mes: hojeChave.slice(0, 7), ate: hoje })
  const despesasMesAtual = despesasPorCategoria(dados.transacoes, { mes: hojeChave.slice(0, 7) })
  const proximasTarefas = ordenarTarefas(
    dados.tarefas.filter((t) => t.status !== 'concluida'),
    'prazo',
  ).slice(0, 5)
  const livrosAtrasados = dados.livros.filter((l) => livroAtrasado(l, hojeChave))
  const focoSemana = minutosPorDia(dados.sessoesFoco, semana)
  const maiorFocoDia = Math.max(1, ...focoSemana.map((d) => d.minutos))

  function graficoMeses(porMes: { mes: string; saldoCentavos: number }[]) {
    const maior = Math.max(1, ...porMes.map((m) => Math.abs(m.saldoCentavos)))
    return (
      <div className="flex h-32 items-end gap-2" role="img" aria-label="Gráfico de saldo dos últimos meses">
        {porMes.map((m) => (
          <div key={m.mes} className="flex flex-1 flex-col items-center gap-1">
            <div
              title={`${m.mes}: ${formatarReais(m.saldoCentavos)}`}
              className={`w-full rounded-t-md ${m.saldoCentavos >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
              style={{ height: `${Math.max(4, (Math.abs(m.saldoCentavos) / maior) * 100)}%` }}
            />
            <span className="text-[10px] text-neutral-600 dark:text-neutral-400">{m.mes.slice(5)}/{m.mes.slice(2, 4)}</span>
          </div>
        ))}
      </div>
    )
  }

  async function importarArquivo(arquivo: File | undefined) {
    if (!arquivo) return
    const texto = await arquivo.text()
    const importados = importarDados(texto)
    if (!importados) {
      setAviso('❌ Arquivo inválido: não é um backup do Painel M-1000.')
      return
    }
    setDados(importados)
    setAviso('✅ Backup importado com sucesso!')
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-6xl px-4 py-6 sm:px-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">
            🎛️ Painel <span className="text-teal-600 dark:text-teal-400">M-1000</span>
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Suas tarefas, foco, hábitos, livros e dinheiro em um só lugar — salvo no navegador.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={botaoNeutro}
            onClick={mudarTema}
            aria-pressed={tema === 'escuro'}
            aria-label={tema === 'escuro' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          >
            {tema === 'escuro' ? '☀️ Tema claro' : '🌙 Tema escuro'}
          </button>
          <button
            type="button"
            className={botaoNeutro}
            onClick={() => baixarArquivo('painel-m1000-backup.json', exportarDados(dados), 'application/json')}
          >
            ⬇️ Exportar backup
          </button>
          <label className={`${botaoNeutro} cursor-pointer`}>
            ⬆️ Importar backup
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void importarArquivo(e.target.files?.[0])}
            />
          </label>
          <button
            type="button"
            className={botaoNeutro}
            onClick={() => {
              if (window.confirm('Redefinir o painel para os dados iniciais? Suas alterações atuais serão apagadas.')) {
                setDados(dadosIniciais(hoje))
                setAviso('Painel redefinido para os dados iniciais.')
              }
            }}
          >
            🔄 Redefinir
          </button>
        </div>
      </header>

      {aviso && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2.5 text-sm text-teal-700 dark:text-teal-200">
          <span>{aviso}</span>
          <button type="button" onClick={() => setAviso('')} aria-label="Fechar aviso" className="font-bold">
            ✕
          </button>
        </div>
      )}

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Seções do painel">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={aba === item.id}
            onClick={() => setAba(item.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              aba === item.id
                ? 'bg-teal-500 text-neutral-950'
                : 'border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700'
            }`}
          >
            {item.rotulo}
          </button>
        ))}
      </nav>

      {aba === 'visao' && (
        <section className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CartaoStat
              titulo="✅ Tarefas"
              valor={`${resumoT.pendentes + resumoT.fazendo} abertas`}
              detalhe={`${resumoT.concluidas} concluídas (${resumoT.percentualConcluido}%) · ${resumoT.vencidas} vencidas`}
            />
            <CartaoStat
              titulo="🍅 Foco hoje"
              valor={formatarDuracao(resumoFocoGeral.minutosHoje)}
              detalhe={`Meta: ${formatarDuracao(dados.metaFocoMinutos)} · sequência de ${resumoFocoGeral.sequenciaDias} dia(s)`}
            />
            <CartaoStat
              titulo="🌱 Hábitos (7 dias)"
              valor={`${percentualHab}%`}
              detalhe={`${resumoHab.marcados}/${resumoHab.possiveis} marcações nesta semana`}
            />
            <CartaoStat
              titulo="💰 Saldo do mês"
              valor={formatarReais(resumoFinAtual.saldoCentavos)}
              detalhe={`Entradas ${formatarReais(resumoFinAtual.entradasCentavos)} · Saídas ${formatarReais(resumoFinAtual.saidasCentavos)}`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cartao}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold">📌 Próximas tarefas</h2>
                <button type="button" onClick={() => setAba('tarefas')} className="text-sm font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200">
                  Ver kanban →
                </button>
              </div>
              {proximasTarefas.length === 0 ? (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">Nada pendente por aqui. 🎉</p>
              ) : (
                <ul className="grid gap-2">
                  {proximasTarefas.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-100 dark:bg-neutral-800/70 px-3 py-2 text-sm">
                      <span className="font-medium">{t.titulo}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${CORES_PRIORIDADE[t.prioridade]}`}>{t.prioridade}</span>
                      {t.dataLimite && (
                        <span className={tarefaVencida(t, hojeChave) ? 'font-bold text-red-600 dark:text-red-300' : 'text-neutral-600 dark:text-neutral-400'}>
                          {tarefaVencida(t, hojeChave) ? '⏰ ' : '📅 '}
                          {formatarData(t.dataLimite)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={cartao}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold">🌱 Hábitos de hoje</h2>
                <button type="button" onClick={() => setAba('habitos')} className="text-sm font-semibold text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200">
                  Ver semana →
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {dados.habitos.map((h) => {
                  const feito = Boolean(h.registros[hojeChave])
                  return (
                    <button
                      key={h.id}
                      type="button"
                      aria-pressed={feito}
                      onClick={() =>
                        setDados((prev) => ({ ...prev, habitos: alternarEm(prev.habitos, h.id, hojeChave) }))
                      }
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                        feito
                          ? 'border-emerald-400 bg-emerald-500 text-neutral-950'
                          : 'border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                      }`}
                    >
                      {h.icone} {h.nome} {feito ? '✓' : ''}
                    </button>
                  )
                })}
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-neutral-600 dark:text-neutral-400">
                  <span>Progresso da semana</span>
                  <span>{percentualHab}%</span>
                </div>
                <Barra percentual={percentualHab} classe="bg-emerald-500" />
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cartao}>
              <h2 className="mb-1 font-bold">💰 Saldo dos últimos 6 meses</h2>
              <p className="mb-3 text-xs text-neutral-600 dark:text-neutral-400">Verde quando o mês fecha positivo, vermelho quando fecha negativo.</p>
              {graficoMeses(resumoFinGeral.porMes)}
            </div>
            <div className={cartao}>
              <h2 className="mb-3 font-bold">📚 Biblioteca</h2>
              <p className="text-sm text-neutral-700 dark:text-neutral-300">
                {statsLivros.lidos} de {statsLivros.total} livros lidos · {statsLivros.favoritos} favoritos ·{' '}
                {statsLivros.paginasLidas} páginas lidas
              </p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs text-neutral-600 dark:text-neutral-400">
                  <span>Meta de leitura: {metaLeitura.lidos}/{metaLeitura.meta} livros</span>
                  <span>{metaLeitura.percentual}%</span>
                </div>
                <Barra percentual={metaLeitura.percentual} classe="bg-violet-500" />
              </div>
              {livrosAtrasados.length > 0 && (
                <ul className="mt-4 grid gap-2">
                  {livrosAtrasados.map((l) => (
                    <li key={l.id} className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200">
                      ⏰ <strong>{l.titulo}</strong> está atrasado com {l.emprestadoPara} (era até{' '}
                      {l.emprestimoAte ? formatarData(l.emprestimoAte) : '—'})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <GraficoDespesasPorCategoria
            despesas={despesasMesAtual}
            descricaoPeriodo={`Mês atual (${hojeChave.slice(0, 7)})`}
          />
        </section>
      )}

      {aba === 'tarefas' && (
        <section className="grid gap-4">
          <form onSubmit={enviarTarefa} className={`${cartao} grid gap-3 sm:grid-cols-2`}>
            <label className="sm:col-span-2">
              <span className={rotulo}>Título *</span>
              <input value={tituloTarefa} onChange={(e) => setTituloTarefa(e.target.value)} placeholder="O que precisa ser feito?" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Descrição</span>
              <input value={descricaoTarefa} onChange={(e) => setDescricaoTarefa(e.target.value)} placeholder="Detalhes (opcional)" className={campo} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className={rotulo}>Prioridade</span>
                <select value={prioridadeTarefa} onChange={(e) => setPrioridadeTarefa(e.target.value as Prioridade)} className={campo}>
                  <option>Baixa</option>
                  <option>Media</option>
                  <option>Alta</option>
                </select>
              </label>
              <label>
                <span className={rotulo}>Data limite</span>
                <input type="date" value={prazoTarefa} onChange={(e) => setPrazoTarefa(e.target.value)} className={campo} />
              </label>
            </div>
            <label>
              <span className={rotulo}>Etiquetas (separadas por vírgula)</span>
              <input value={etiquetasTarefa} onChange={(e) => setEtiquetasTarefa(e.target.value)} placeholder="estudo, prova, projeto" className={campo} />
            </label>
            <div className="flex items-end">
              <button type="submit" disabled={!tituloTarefa.trim()} className={botaoTeal}>
                ➕ Adicionar tarefa
              </button>
            </div>
          </form>

          <div className={`${cartao} grid gap-3 md:grid-cols-6`}>
            <label className="md:col-span-2">
              <span className={rotulo}>Buscar</span>
              <input value={buscaTarefa} onChange={(e) => setBuscaTarefa(e.target.value)} placeholder="Título ou descrição…" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Status</span>
              <select value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value as StatusTarefa | 'todas')} className={campo}>
                <option value="todas">Todas</option>
                <option value="pendente">Pendentes</option>
                <option value="fazendo">Fazendo</option>
                <option value="concluida">Concluídas</option>
              </select>
            </label>
            <label>
              <span className={rotulo}>Prioridade</span>
              <select value={prioridadeFiltro} onChange={(e) => setPrioridadeFiltro(e.target.value as Prioridade | 'todas')} className={campo}>
                <option value="todas">Todas</option>
                <option>Baixa</option>
                <option>Media</option>
                <option>Alta</option>
              </select>
            </label>
            <label>
              <span className={rotulo}>Etiqueta</span>
              <input value={tagFiltro} onChange={(e) => setTagFiltro(e.target.value)} placeholder="ex.: estudo" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Ordenar</span>
              <select value={ordenacaoTarefas} onChange={(e) => setOrdenacaoTarefas(e.target.value as 'recentes' | 'prazo' | 'prioridade')} className={campo}>
                <option value="recentes">Mais recentes</option>
                <option value="prazo">Por prazo</option>
                <option value="prioridade">Por prioridade</option>
              </select>
            </label>
            <div className="flex flex-wrap items-end gap-4 md:col-span-6">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={soVencidas} onChange={(e) => setSoVencidas(e.target.checked)} className="h-4 w-4 accent-red-500" />
                Só vencidas ({resumoT.vencidas})
              </label>
              <button
                type="button"
                className={botaoNeutro}
                disabled={resumoT.pendentes + resumoT.fazendo === 0}
                onClick={() => setDados((prev) => ({ ...prev, tarefas: concluirTodasTarefas(prev.tarefas) }))}
              >
                ✔ Concluir todas as abertas
              </button>
              <button
                type="button"
                className={botaoNeutro}
                disabled={resumoT.concluidas === 0}
                onClick={() => setDados((prev) => ({ ...prev, tarefas: apagarConcluidas(prev.tarefas) }))}
              >
                🧹 Apagar concluídas ({resumoT.concluidas})
              </button>
              <span className="text-sm text-neutral-600 dark:text-neutral-400">
                {tarefasFiltradas.length} de {resumoT.total} · Alta {resumoT.porPrioridade.Alta} · Média {resumoT.porPrioridade.Media} · Baixa {resumoT.porPrioridade.Baixa}
              </span>
            </div>
            {resumoT.etiquetas.length > 0 && (
              <div className="flex flex-wrap gap-1.5 md:col-span-6">
                {resumoT.etiquetas.map((item) => (
                  <button
                    key={item.etiqueta}
                    type="button"
                    onClick={() => setTagFiltro(item.etiqueta)}
                    className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                  >
                    #{item.etiqueta} ({item.total})
                  </button>
                ))}
                {tagFiltro && (
                  <button type="button" onClick={() => setTagFiltro('')} className="rounded-full bg-red-500/20 px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-300">
                    limpar filtro #{tagFiltro} ✕
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {COLUNAS_KANBAN.map((coluna) => {
              const daColuna = tarefasFiltradas.filter((t) => t.status === coluna.status)
              return (
                <div key={coluna.status} className="grid content-start gap-3">
                  <h3 className="font-bold">
                    {coluna.titulo} <span className="text-sm font-normal text-neutral-600 dark:text-neutral-400">({daColuna.length})</span>
                  </h3>
                  {daColuna.length === 0 && (
                    <p className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-4 text-center text-sm text-neutral-500">
                      Nenhuma tarefa aqui.
                    </p>
                  )}
                  {daColuna.map((t) => (
                    <article key={t.id} className={`${cartao} grid gap-2.5`}>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className={`font-bold leading-snug ${t.status === 'concluida' ? 'text-neutral-600 dark:text-neutral-400 line-through' : ''}`}>{t.titulo}</h4>
                        <button
                          type="button"
                          aria-label={`Excluir tarefa ${t.titulo}`}
                          onClick={() => setDados((prev) => ({ ...prev, tarefas: removerTarefa(prev.tarefas, t.id) }))}
                          className="text-neutral-500 hover:text-red-600 dark:hover:text-red-300"
                        >
                          🗑
                        </button>
                      </div>
                      {t.descricao && <p className="text-sm text-neutral-600 dark:text-neutral-400">{t.descricao}</p>}
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${CORES_PRIORIDADE[t.prioridade]}`}>{t.prioridade}</span>
                        {t.etiquetas.map((etiqueta) => (
                          <button
                            key={etiqueta}
                            type="button"
                            onClick={() => setTagFiltro(etiqueta)}
                            className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 text-xs text-teal-700 dark:text-teal-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                          >
                            #{etiqueta}
                          </button>
                        ))}
                        {t.dataLimite && (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tarefaVencida(t, hojeChave) ? 'bg-red-500/20 text-red-600 dark:text-red-300' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'}`}>
                            {tarefaVencida(t, hojeChave) ? '⏰ Vencida · ' : '📅 '}
                            {formatarData(t.dataLimite)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                          Mover para
                          <select
                            value={t.status}
                            aria-label={`Mover tarefa ${t.titulo} para outro status`}
                            onChange={(e) =>
                              setDados((prev) => ({ ...prev, tarefas: moverTarefa(prev.tarefas, t.id, e.target.value as StatusTarefa) }))
                            }
                            className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 px-2 py-1.5 text-sm text-neutral-900 dark:text-neutral-100"
                          >
                            <option value="pendente">Pendente</option>
                            <option value="fazendo">Fazendo</option>
                            <option value="concluida">Concluída</option>
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={() => setDados((prev) => ({ ...prev, tarefas: alternarConclusao(prev.tarefas, t.id) }))}
                          className={botaoNeutro}
                        >
                          {t.status === 'concluida' ? '↩️ Reabrir' : '✔ Concluir'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {aba === 'foco' && (
        <section className="grid gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={`${cartao} text-center`}>
              <h2 className="font-bold">🍅 Pomodoro</h2>
              <p className={`mt-2 text-6xl font-extrabold tabular-nums ${rodando ? 'text-teal-700 dark:text-teal-300' : ''}`} aria-live="polite">
                {formatarTempo(segundosLeft)}
              </p>
              <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                {rodando ? 'Foco! Nada de distrações. 💪' : 'Pronto para concentrar?'}
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {[15, 25, 50].map((minutos) => (
                  <button
                    key={minutos}
                    type="button"
                    onClick={() => escolherDuracao(minutos)}
                    aria-pressed={minutosPlanejados === minutos}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                      minutosPlanejados === minutos ? 'bg-teal-500 text-neutral-950' : 'bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {minutos} min
                  </button>
                ))}
              </div>
              <label className="mx-auto mt-4 block max-w-xs text-left">
                <span className={rotulo}>O que você vai fazer?</span>
                <input value={rotuloTimer} onChange={(e) => setRotuloTimer(e.target.value)} className={campo} placeholder="Ex.: Estudar física" />
              </label>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={iniciarPausarTimer} className={botaoTeal}>
                  {rodando ? '⏸ Pausar' : segundosLeft < minutosPlanejados * 60 ? '▶ Continuar' : '▶ Começar'}
                </button>
                <button type="button" onClick={concluirTimerAgora} disabled={!rodando && segundosLeft === minutosPlanejados * 60} className={botaoNeutro}>
                  ✔ Concluir e registrar
                </button>
                <button type="button" onClick={reiniciarTimer} className={botaoNeutro}>
                  🔄 Reiniciar
                </button>
              </div>
              {mensagemFoco && <p className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{mensagemFoco}</p>}
              <div className="mx-auto mt-5 max-w-sm text-left">
                <div className="mb-1 flex justify-between text-xs text-neutral-600 dark:text-neutral-400">
                  <span>Progresso de hoje</span>
                  <span>
                    {formatarDuracao(resumoFocoGeral.minutosHoje)} de {formatarDuracao(dados.metaFocoMinutos)}
                  </span>
                </div>
                <Barra percentual={dados.metaFocoMinutos > 0 ? (resumoFocoGeral.minutosHoje / dados.metaFocoMinutos) * 100 : 0} classe="bg-teal-400" />
                <form
                  className="mt-3 flex items-end gap-2"
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault()
                    const meta = Math.round(Number(metaFocoTexto))
                    if (meta >= 1) {
                      setDados((prev) => ({ ...prev, metaFocoMinutos: meta }))
                      setAviso(`🎯 Meta diária de foco definida em ${meta} min.`)
                    }
                  }}
                >
                  <label className="flex-1">
                    <span className={rotulo}>Meta diária (min)</span>
                    <input type="number" min={1} value={metaFocoTexto} onChange={(e) => setMetaFocoTexto(e.target.value)} className={campo} />
                  </label>
                  <button type="submit" className={botaoNeutro}>
                    Salvar meta
                  </button>
                </form>
              </div>
            </div>

            <div className={cartao}>
              <h2 className="mb-3 font-bold">📊 Últimos 7 dias</h2>
              <div className="flex h-36 items-end gap-2" role="img" aria-label="Minutos de foco por dia nos últimos 7 dias">
                {focoSemana.map((dia) => (
                  <div key={dia.chave} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-neutral-700 dark:text-neutral-300">{dia.minutos > 0 ? `${dia.minutos}m` : ''}</span>
                    <div
                      title={`${dia.chave}: ${dia.minutos} min`}
                      className={`w-full rounded-t-md ${dia.chave === hojeChave ? 'bg-teal-400' : 'bg-teal-700'}`}
                      style={{ height: `${Math.max(3, (dia.minutos / maiorFocoDia) * 100)}%` }}
                    />
                    <span className="text-[10px] text-neutral-600 dark:text-neutral-400">{dia.chave.slice(8)}/{dia.chave.slice(5, 7)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-neutral-100 dark:bg-neutral-800/70 p-2">
                  <p className="font-extrabold">{formatarDuracao(resumoFocoGeral.minutosSemana)}</p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">nesta semana</p>
                </div>
                <div className="rounded-lg bg-neutral-100 dark:bg-neutral-800/70 p-2">
                  <p className="font-extrabold">{resumoFocoGeral.diasAtivosSemana}/7</p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">dias ativos</p>
                </div>
                <div className="rounded-lg bg-neutral-100 dark:bg-neutral-800/70 p-2">
                  <p className="font-extrabold">{resumoFocoGeral.sequenciaDias} dia(s)</p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">sequência</p>
                </div>
              </div>

              <form
                className="mt-5 grid gap-3 sm:grid-cols-3"
                onSubmit={(e: FormEvent) => {
                  e.preventDefault()
                  const minutos = Math.round(Number(minutosManual))
                  if (!rotuloManual.trim() || !dataManual || !(minutos > 0)) return
                  setDados((prev) => ({
                    ...prev,
                    sessoesFoco: registrarSessao(prev.sessoesFoco, { data: dataManual, minutos, rotulo: rotuloManual }, novoId('foco')),
                  }))
                  setRotuloManual('')
                  setMensagemFoco(`✅ Sessão manual de ${minutos} min registrada.`)
                }}
              >
                <label>
                  <span className={rotulo}>Rótulo</span>
                  <input value={rotuloManual} onChange={(e) => setRotuloManual(e.target.value)} placeholder="Ex.: Revisão de física" className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Data</span>
                  <input type="date" value={dataManual} onChange={(e) => setDataManual(e.target.value)} className={campo} />
                </label>
                <label>
                  <span className={rotulo}>Minutos</span>
                  <input type="number" min={1} value={minutosManual} onChange={(e) => setMinutosManual(e.target.value)} className={campo} />
                </label>
                <button type="submit" className={`${botaoTeal} sm:col-span-3`}>
                  ➕ Registrar sessão manualmente
                </button>
              </form>
            </div>
          </div>

          <div className={cartao}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">
                🗂 Histórico <span className="text-sm font-normal text-neutral-600 dark:text-neutral-400">({resumoFocoGeral.totalSessoes} sessões)</span>
              </h2>
              <button
                type="button"
                className={botaoNeutro}
                onClick={() => baixarArquivo('sessoes-foco.csv', exportarCsvSessoes(dados.sessoesFoco), 'text/csv;charset=utf-8')}
              >
                ⬇️ Exportar CSV
              </button>
            </div>
            {dados.sessoesFoco.length === 0 ? (
              <p className="text-sm text-neutral-600 dark:text-neutral-400">Nenhuma sessão registrada ainda. Complete um pomodoro! 🍅</p>
            ) : (
              <ul className="grid gap-2">
                {dados.sessoesFoco.slice(0, 12).map((sessao) => (
                  <li key={sessao.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 px-3 py-2 text-sm">
                    <span className="font-semibold">{sessao.rotulo}</span>
                    <span className="text-neutral-600 dark:text-neutral-400">
                      {formatarData(sessao.data)} · {sessao.minutos} min ({formatarDuracao(sessao.minutos)})
                    </span>
                    <button
                      type="button"
                      aria-label={`Excluir sessão ${sessao.rotulo}`}
                      onClick={() => setDados((prev) => ({ ...prev, sessoesFoco: removerSessao(prev.sessoesFoco, sessao.id) }))}
                      className="ml-auto text-neutral-500 hover:text-red-600 dark:hover:text-red-300"
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {aba === 'habitos' && (
        <section className="grid gap-4">
          <form
            className={`${cartao} grid gap-3 sm:grid-cols-4`}
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              if (!nomeHabito.trim()) return
              setDados((prev) => ({ ...prev, habitos: adicionarHabito(prev.habitos, nomeHabito, iconeHabito, metaHabito, novoId('habito')) }))
              setNomeHabito('')
              setIconeHabito('⭐')
              setMetaHabito(3)
            }}
          >
            <label className="sm:col-span-2">
              <span className={rotulo}>Nome do hábito</span>
              <input value={nomeHabito} onChange={(e) => setNomeHabito(e.target.value)} placeholder="Ex.: Meditar 10 min" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Ícone (emoji)</span>
              <input value={iconeHabito} onChange={(e) => setIconeHabito(e.target.value)} maxLength={4} className={campo} />
            </label>
            <label>
              <span className={rotulo}>Meta semanal</span>
              <select value={metaHabito} onChange={(e) => setMetaHabito(Number(e.target.value))} className={campo}>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n}x por semana
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={!nomeHabito.trim()} className={`${botaoTeal} sm:col-span-4`}>
              ➕ Adicionar hábito
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={botaoTeal}
              onClick={() => setDados((prev) => ({ ...prev, habitos: marcarDiaEmTodos(prev.habitos, hojeChave) }))}
            >
              ✔ Marcar hoje em todos
            </button>
            <button type="button" className={botaoNeutro} onClick={() => void copiarResumoHabitos()}>
              {copiado ? '✅ Copiado!' : '📋 Copiar resumo da semana'}
            </button>
            <button
              type="button"
              className={botaoNeutro}
              onClick={() => setDados((prev) => ({ ...prev, habitos: limparJanela(prev.habitos, semana) }))}
            >
              🧹 Limpar esta semana
            </button>
            <span className="text-sm text-neutral-600 dark:text-neutral-400">
              {resumoHab.marcados}/{resumoHab.possiveis} marcações ({percentualHab}%)
            </span>
          </div>

          <div className="grid gap-4">
            {dados.habitos.map((habito) => {
              const pct = percentualMeta(habito, semana)
              const feitos = frequenciaNaJanela(habito, semana)
              return (
                <article key={habito.id} className={cartao}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold">
                      {habito.icone} {habito.nome}
                    </h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2 py-1 font-semibold text-orange-700 dark:text-orange-300">
                        🔥 {sequenciaAtual(habito, hoje)} dia(s)
                      </span>
                      <span className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2 py-1 font-semibold text-teal-700 dark:text-teal-300">
                        recorde: {maiorSequencia(habito)}
                      </span>
                      <label>
                        <span className="sr-only">Meta semanal de {habito.nome}</span>
                        <select
                          value={habito.metaSemanal}
                          onChange={(e) =>
                            setDados((prev) => ({ ...prev, habitos: definirMeta(prev.habitos, habito.id, Number(e.target.value)) }))
                          }
                          className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                            <option key={n} value={n}>
                              meta {n}x/sem
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        aria-label={`Excluir hábito ${habito.nome}`}
                        onClick={() => setDados((prev) => ({ ...prev, habitos: removerHabito(prev.habitos, habito.id) }))}
                        className="text-neutral-500 hover:text-red-600 dark:hover:text-red-300"
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-7 gap-1.5">
                    {semana.map((chave) => {
                      const data = new Date(`${chave}T12:00:00`)
                      const letra = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'][data.getDay()]
                      const feito = Boolean(habito.registros[chave])
                      return (
                        <button
                          key={chave}
                          type="button"
                          aria-pressed={feito}
                          aria-label={`${habito.nome} em ${formatarData(chave)}`}
                          onClick={() => setDados((prev) => ({ ...prev, habitos: alternarEm(prev.habitos, habito.id, chave) }))}
                          className={`rounded-lg border px-1 py-2 text-center text-xs font-semibold transition ${
                            feito
                              ? 'border-emerald-400 bg-emerald-500 text-neutral-950'
                              : chave === hojeChave
                                ? 'border-teal-500 bg-neutral-100 dark:bg-neutral-800 text-teal-700 dark:text-teal-200'
                                : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                          }`}
                        >
                          <span className="block">{letra}</span>
                          <span className="block text-base leading-tight">{chave.slice(8)}</span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-neutral-600 dark:text-neutral-400">
                      <span>
                        {feitos}/{habito.metaSemanal} da meta semanal
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <Barra percentual={pct} classe="bg-emerald-500" />
                  </div>
                </article>
              )
            })}
            {dados.habitos.length === 0 && (
              <p className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
                Nenhum hábito ainda — adicione o primeiro acima. 🌱
              </p>
            )}
          </div>

          <div className={cartao}>
            <h2 className="mb-1 font-bold">🗓️ Heatmap do mês</h2>
            <p className="mb-3 text-xs text-neutral-600 dark:text-neutral-400">
              Intensidade conforme quantos hábitos foram marcados em cada dia.
            </p>
            <div className="flex flex-wrap gap-1" role="img" aria-label="Mapa de calor de hábitos do mês">
              {contagemMes.map((dia) => {
                const nivel = nivelIntensidade(dia.total, dados.habitos.length)
                return (
                  <div
                    key={dia.chave}
                    title={`${formatarData(dia.chave)}: ${dia.total} hábito(s)`}
                    className={`flex h-9 w-9 items-center justify-center rounded-md text-[11px] font-bold ${
                      nivel === 4
                        ? 'text-neutral-950'
                        : nivel === 0
                          ? 'text-neutral-600 dark:text-neutral-300'
                          : 'text-neutral-100'
                    } ${CORES_HEATMAP[nivel]}`}
                  >
                    {dia.chave.slice(8)}
                  </div>
                )
              })}
            </div>
            <p className="mt-3 text-xs text-neutral-500">
              {contagemMes.filter((d) => d.total > 0).length} dia(s) com pelo menos um hábito marcado neste mês.
            </p>
          </div>
        </section>
      )}

      {aba === 'biblioteca' && (
        <section className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CartaoStat titulo="📚 Livros" valor={`${statsLivros.lidos}/${statsLivros.total}`} detalhe={`${statsLivros.naoLidos} na fila de leitura`} />
            <CartaoStat titulo="⭐ Nota média" valor={statsLivros.notaMedia ? statsLivros.notaMedia.toFixed(1).replace('.', ',') : '—'} detalhe={`${statsLivros.favoritos} favoritos ♥`} />
            <CartaoStat titulo="📄 Páginas lidas" valor={String(statsLivros.paginasLidas)} detalhe="Somando os livros concluídos" />
            <CartaoStat
              titulo="⏰ Empréstimos"
              valor={`${statsLivros.emprestados} ativo(s)`}
              detalhe={statsLivros.atrasados > 0 ? `${statsLivros.atrasados} atrasado(s)!` : 'nenhum atrasado 🎉'}
            />
          </div>

          <div className={cartao}>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">🎯 Meta de leitura</h2>
              <form
                className="flex items-end gap-2"
                onSubmit={(e: FormEvent<HTMLFormElement>) => {
                  e.preventDefault()
                  const campoMeta = e.currentTarget.elements.namedItem('meta-leitura') as HTMLInputElement | null
                  const meta = Math.round(Number(campoMeta?.value ?? metaLeitura.meta))
                  if (meta >= 1) setDados((prev) => ({ ...prev, metaLeitura: meta }))
                }}
              >
                <label>
                  <span className={rotulo}>Livros no ano</span>
                  <input
                    type="number"
                    min={1}
                    defaultValue={dados.metaLeitura}
                    key={dados.metaLeitura}
                    name="meta-leitura"
                    className="w-24 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-sm"
                  />
                </label>
                <button type="submit" className={botaoNeutro}>
                  Salvar
                </button>
              </form>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {metaLeitura.lidos} lidos · faltam {metaLeitura.restantes} para bater a meta de {metaLeitura.meta}
            </p>
            <div className="mt-2">
              <Barra percentual={metaLeitura.percentual} classe="bg-violet-500" />
              <p className="mt-1 text-right text-xs text-neutral-600 dark:text-neutral-400">{metaLeitura.percentual}%</p>
            </div>
          </div>

          <form
            className={`${cartao} grid gap-3 sm:grid-cols-2 lg:grid-cols-4`}
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              if (!tituloLivro.trim() || !autorLivro.trim()) return
              setDados((prev) => ({
                ...prev,
                livros: adicionarLivro(
                  prev.livros,
                  {
                    titulo: tituloLivro,
                    autor: autorLivro,
                    ano: anoLivro.trim() ? Number(anoLivro) : null,
                    genero: generoLivro,
                    paginas: paginasLivro ? Number(paginasLivro) : 0,
                    nota: notaLivro,
                    favorito: favoritoLivro,
                  },
                  novoId('livro'),
                ),
              }))
              setTituloLivro('')
              setAutorLivro('')
              setAnoLivro('')
              setGeneroLivro('')
              setPaginasLivro('')
              setNotaLivro(0)
              setFavoritoLivro(false)
            }}
          >
            <label>
              <span className={rotulo}>Título *</span>
              <input value={tituloLivro} onChange={(e) => setTituloLivro(e.target.value)} placeholder="Nome do livro" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Autor *</span>
              <input value={autorLivro} onChange={(e) => setAutorLivro(e.target.value)} placeholder="Quem escreveu" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Ano</span>
              <input type="number" value={anoLivro} onChange={(e) => setAnoLivro(e.target.value)} placeholder="2026" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Gênero</span>
              <input value={generoLivro} onChange={(e) => setGeneroLivro(e.target.value)} placeholder="ficção, romance…" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Páginas</span>
              <input type="number" min={0} value={paginasLivro} onChange={(e) => setPaginasLivro(e.target.value)} placeholder="320" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Nota inicial (0–5)</span>
              <select value={notaLivro} onChange={(e) => setNotaLivro(Number(e.target.value))} className={campo}>
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? 'Sem nota' : `${n} estrela(s)`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={favoritoLivro} onChange={(e) => setFavoritoLivro(e.target.checked)} className="h-4 w-4 accent-red-500" />
              ♥ Favorito
            </label>
            <div className="flex items-end">
              <button type="submit" disabled={!tituloLivro.trim() || !autorLivro.trim()} className={botaoTeal}>
                ➕ Adicionar livro
              </button>
            </div>
          </form>

          <div className={`${cartao} grid gap-3 md:grid-cols-5`}>
            <label className="md:col-span-2">
              <span className={rotulo}>Buscar</span>
              <input value={buscaLivro} onChange={(e) => setBuscaLivro(e.target.value)} placeholder="Título ou autor…" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Gênero</span>
              <select value={generoFiltro} onChange={(e) => setGeneroFiltro(e.target.value)} className={campo}>
                <option value="">Todos</option>
                {generosUnicos(dados.livros).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={rotulo}>Leitura</span>
              <select value={lidosFiltro} onChange={(e) => setLidosFiltro(e.target.value as 'todos' | 'lidos' | 'nao-lidos')} className={campo}>
                <option value="todos">Todos</option>
                <option value="lidos">Lidos</option>
                <option value="nao-lidos">Não lidos</option>
              </select>
            </label>
            <label>
              <span className={rotulo}>Empréstimos</span>
              <select value={filtroEmprestimo} onChange={(e) => setFiltroEmprestimo(e.target.value as 'todos' | 'emprestados' | 'atrasados')} className={campo}>
                <option value="todos">Todos</option>
                <option value="emprestados">Emprestados</option>
                <option value="atrasados">Atrasados</option>
              </select>
            </label>
            <div className="flex flex-wrap items-end gap-4 md:col-span-5">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={soFavoritosLivros} onChange={(e) => setSoFavoritosLivros(e.target.checked)} className="h-4 w-4 accent-red-500" />
                Só favoritos ♥
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                Ordenar
                <select value={ordemLivros} onChange={(e) => setOrdemLivros(e.target.value as 'titulo' | 'nota' | 'paginas' | 'ano')} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 px-2 py-1.5 text-sm text-neutral-900 dark:text-neutral-100">
                  <option value="titulo">Título</option>
                  <option value="nota">Melhor nota</option>
                  <option value="paginas">Mais páginas</option>
                  <option value="ano">Mais recentes</option>
                </select>
              </label>
              <span className="text-sm text-neutral-600 dark:text-neutral-400">{livrosFiltrados.length} livro(s)</span>
            </div>
          </div>

          {livrosFiltrados.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800 p-6 text-center text-sm text-neutral-600 dark:text-neutral-400">
              Nenhum livro com esses filtros. 📭
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {livrosFiltrados.map((livro) => (
                <LivroCard
                  key={livro.id}
                  livro={livro}
                  hojeChave={hojeChave}
                  onFavorito={(id) => setDados((prev) => ({ ...prev, livros: alternarFavorito(prev.livros, id) }))}
                  onLido={(id) => setDados((prev) => ({ ...prev, livros: alternarLido(prev.livros, id) }))}
                  onNota={(id, nota) => setDados((prev) => ({ ...prev, livros: definirNota(prev.livros, id, nota) }))}
                  onEmprestar={(id, pessoa, dias) =>
                    setDados((prev) => ({ ...prev, livros: emprestarLivro(prev.livros, id, pessoa, dias, hoje) }))
                  }
                  onDevolver={(id) => setDados((prev) => ({ ...prev, livros: devolverLivro(prev.livros, id) }))}
                  onRemover={(id) => setDados((prev) => ({ ...prev, livros: removerLivro(prev.livros, id) }))}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {aba === 'financas' && (
        <section className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <CartaoStat titulo="💰 Saldo" valor={formatarReais(resumoFinMes.saldoCentavos)} detalhe={`Mês ${mesFiltroFin || '—'} · ${resumoFinMes.totalTransacoes} lançamentos`} />
            <CartaoStat titulo="⬆️ Entradas" valor={formatarReais(resumoFinMes.entradasCentavos)} detalhe="No mês selecionado" />
            <CartaoStat titulo="⬇️ Saídas" valor={formatarReais(resumoFinMes.saidasCentavos)} detalhe="No mês selecionado" />
            <CartaoStat titulo="🏦 Saldo geral" valor={formatarReais(resumoFinGeral.saldoCentavos)} detalhe="Todas as transações" />
          </div>

          <GraficoDespesasPorCategoria
            despesas={despesasFinPeriodo}
            descricaoPeriodo={mesFiltroFin ? `Mês ${mesFiltroFin} (filtro acima)` : 'Todo o período'}
          />

          <form className={`${cartao} grid gap-3 sm:grid-cols-2 lg:grid-cols-5`} onSubmit={enviarTransacao}>
            <label className="lg:col-span-2">
              <span className={rotulo}>Descrição *</span>
              <input value={descricaoFin} onChange={(e) => setDescricaoFin(e.target.value)} placeholder="Ex.: Mercado da semana" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Tipo</span>
              <select value={tipoFin} onChange={(e) => setTipoFin(e.target.value as TipoTransacao)} className={campo}>
                <option value="saida">Saída</option>
                <option value="entrada">Entrada</option>
              </select>
            </label>
            <label>
              <span className={rotulo}>Valor (R$) *</span>
              <input value={valorFin} onChange={(e) => setValorFin(e.target.value)} placeholder="12,50" inputMode="decimal" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Categoria</span>
              <input value={categoriaFin} onChange={(e) => setCategoriaFin(e.target.value)} placeholder="mercado, livros…" list="categorias-fin" className={campo} />
              <datalist id="categorias-fin">
                {categoriasUnicas(dados.transacoes).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label>
              <span className={rotulo}>Data *</span>
              <input type="date" value={dataFin} onChange={(e) => setDataFin(e.target.value)} className={campo} />
            </label>
            <div className="flex flex-wrap items-end gap-2 lg:col-span-5">
              <button type="submit" className={botaoTeal}>
                {editandoId ? '💾 Salvar edição' : '➕ Adicionar transação'}
              </button>
              {editandoId && (
                <button
                  type="button"
                  className={botaoNeutro}
                  onClick={() => {
                    setEditandoId(null)
                    setDescricaoFin('')
                    setValorFin('')
                    setCategoriaFin('')
                  }}
                >
                  Cancelar edição
                </button>
              )}
              {erroFin && <span className="text-sm font-semibold text-red-600 dark:text-red-300">{erroFin}</span>}
            </div>
          </form>

          <div className={`${cartao} grid gap-3 md:grid-cols-4`}>
            <label>
              <span className={rotulo}>Buscar</span>
              <input value={buscaFin} onChange={(e) => setBuscaFin(e.target.value)} placeholder="Descrição…" className={campo} />
            </label>
            <label>
              <span className={rotulo}>Tipo</span>
              <select value={tipoFiltroFin} onChange={(e) => setTipoFiltroFin(e.target.value as TipoTransacao | 'todas')} className={campo}>
                <option value="todas">Todas</option>
                <option value="entrada">Entradas</option>
                <option value="saida">Saídas</option>
              </select>
            </label>
            <label>
              <span className={rotulo}>Categoria</span>
              <select value={categoriaFiltroFin} onChange={(e) => setCategoriaFiltroFin(e.target.value)} className={campo}>
                <option value="">Todas</option>
                {categoriasUnicas(dados.transacoes).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className={rotulo}>Mês</span>
              <input type="month" value={mesFiltroFin} onChange={(e) => setMesFiltroFin(e.target.value)} className={campo} />
            </label>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={cartao}>
              <h2 className="mb-3 font-bold">🏷️ Por categoria{mesFiltroFin ? ` (${mesFiltroFin})` : ''}</h2>
              {resumoFinMes.porCategoria.length === 0 ? (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">Sem transações neste mês.</p>
              ) : (
                <ul className="grid gap-3">
                  {resumoFinMes.porCategoria.map((c) => {
                    const maiorSaida = Math.max(1, ...resumoFinMes.porCategoria.map((x) => x.saidasCentavos), ...resumoFinMes.porCategoria.map((x) => x.entradasCentavos))
                    return (
                      <li key={c.categoria}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-semibold">{c.categoria}</span>
                          <span className={c.saldoCentavos >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}>
                            {formatarReais(c.saldoCentavos)}
                          </span>
                        </div>
                        <div className="grid gap-1">
                          <Barra percentual={(c.entradasCentavos / maiorSaida) * 100} classe="bg-emerald-500" />
                          <Barra percentual={(c.saidasCentavos / maiorSaida) * 100} classe="bg-red-500" />
                        </div>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          ⬆️ {formatarReais(c.entradasCentavos)} · ⬇️ {formatarReais(c.saidasCentavos)}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <div className={cartao}>
              <h2 className="mb-1 font-bold">📈 Saldo mensal (6 meses)</h2>
              <p className="mb-3 text-xs text-neutral-600 dark:text-neutral-400">Clique numa barra para filtrar aquele mês.</p>
              <div className="flex h-32 items-end gap-2">
                {resumoFinGeral.porMes.map((m) => {
                  const maior = Math.max(1, ...resumoFinGeral.porMes.map((x) => Math.abs(x.saldoCentavos)))
                  return (
                    <button
                      key={m.mes}
                      type="button"
                      onClick={() => setMesFiltroFin(m.mes)}
                      title={`${m.mes}: ${formatarReais(m.saldoCentavos)}`}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <span
                        className={`w-full rounded-t-md ${m.saldoCentavos >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                        style={{ height: `${Math.max(4, (Math.abs(m.saldoCentavos) / maior) * 100)}%` }}
                      />
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-400">
                        {m.mes.slice(5)}/{m.mes.slice(2, 4)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className={cartao}>
            <h2 className="mb-3 font-bold">
              🧾 Transações <span className="text-sm font-normal text-neutral-600 dark:text-neutral-400">({transacoesFiltradas.length})</span>
            </h2>
            {transacoesFiltradas.length === 0 ? (
              <p className="text-sm text-neutral-600 dark:text-neutral-400">Nenhuma transação com esses filtros.</p>
            ) : (
              <ul className="grid gap-2">
                {transacoesFiltradas.map((tx) => (
                  <li key={tx.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-neutral-100 dark:bg-neutral-800/60 px-3 py-2 text-sm">
                    <span className={tx.tipo === 'entrada' ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'} aria-hidden>
                      {tx.tipo === 'entrada' ? '⬆️' : '⬇️'}
                    </span>
                    <span className="font-semibold">{tx.descricao}</span>
                    <span className="rounded-full bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 text-xs text-neutral-700 dark:text-neutral-300">{tx.categoria}</span>
                    <span className="text-neutral-600 dark:text-neutral-400">{formatarData(tx.data)}</span>
                    <span className={`ml-auto font-bold ${tx.tipo === 'entrada' ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-600 dark:text-red-300'}`}>
                      {tx.tipo === 'entrada' ? '+' : '−'}
                      {formatarReais(tx.valorCentavos)}
                    </span>
                    <button type="button" onClick={() => editarTransacao(tx)} className="text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200" aria-label={`Editar ${tx.descricao}`}>
                      ✏️
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir ${tx.descricao}`}
                      onClick={() => setDados((prev) => ({ ...prev, transacoes: removerTransacao(prev.transacoes, tx.id) }))}
                      className="text-neutral-500 hover:text-red-600 dark:hover:text-red-300"
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <footer className="mt-10 border-t border-neutral-200 dark:border-neutral-800 pt-4 text-center text-sm text-neutral-500">
        Painel M-1000 · React + Tailwind CSS v4 + Vite · dados salvos só no seu navegador (localStorage) ·
        exporte um backup antes de limpar o navegador · feito por{' '}
        <a className="text-teal-700 dark:text-teal-300 hover:underline" href="https://github.com/M100-ROSE">
          Kaike Guerlinguer (@M100-ROSE)
        </a>
      </footer>
    </div>
  )
}


