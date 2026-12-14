import React, { useEffect, useState } from 'react'
import {
  Plus,
  X,
  ShoppingBag,
  Trash2,
  Lock,
  LogOut,
  Upload,
  Pencil,
  Check,
  Search,
  Send,
  Image as ImageIcon,
  ArrowLeft,
} from 'lucide-react'
import { supabase } from './lib/supabase'

const CATEGORIAS = ['Todos', 'Vinhos', 'Perfumaria', 'Cosméticos', 'Embalagens']
const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '5543984921161'
const STORAGE_CARRINHO = 'altto_catalogo_carrinho_v1'
const STORAGE_CIDADE = 'altto_catalogo_cidade_v1'
const STORAGE_PAGAMENTO = 'altto_catalogo_pagamento_v1'

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function lerCarrinhoSalvo() {
  try {
    const salvo = localStorage.getItem(STORAGE_CARRINHO)
    const parsed = salvo ? JSON.parse(salvo) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function App() {
  const [idadeConfirmada, setIdadeConfirmada] = useState(false)
  const [acessoBloqueado, setAcessoBloqueado] = useState(false)

  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [categoriaAtiva, setCategoriaAtiva] = useState('Todos')
  const [busca, setBusca] = useState('')
  const [produtoZoom, setProdutoZoom] = useState(null)

  const [carrinho, setCarrinho] = useState(() => lerCarrinhoSalvo())
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [cidadeEntrega, setCidadeEntrega] = useState(
    () => localStorage.getItem(STORAGE_CIDADE) || 'Londrina'
  )
  const [formaPagamento, setFormaPagamento] = useState(
    () => localStorage.getItem(STORAGE_PAGAMENTO) || 'PIX'
  )

  const [session, setSession] = useState(null)
  const [modalLoginAberto, setModalLoginAberto] = useState(false)
  const [painelAdminAberto, setPainelAdminAberto] = useState(false)
  const [emailLogin, setEmailLogin] = useState('')
  const [senhaLogin, setSenhaLogin] = useState('')
  const [erroLogin, setErroLogin] = useState('')
  const [entrando, setEntrando] = useState(false)

  const [editandoId, setEditandoId] = useState(null)
  const [codigoForm, setCodigoForm] = useState('')
  const [nomeForm, setNomeForm] = useState('')
  const [categoriaForm, setCategoriaForm] = useState('Vinhos')
  const [precoForm, setPrecoForm] = useState('')
  const [versoForm, setVersoForm] = useState('')
  const [imagemUrlForm, setImagemUrlForm] = useState('')
  const [arquivoFoto, setArquivoFoto] = useState(null)
  const [salvandoProduto, setSalvandoProduto] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CARRINHO, JSON.stringify(carrinho))
    } catch {
      // ignora erro de armazenamento cheio ou bloqueado
    }
  }, [carrinho])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CIDADE, cidadeEntrega)
    } catch {
      // ignora erro de armazenamento
    }
  }, [cidadeEntrega])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PAGAMENTO, formaPagamento)
    } catch {
      // ignora erro de armazenamento
    }
  }, [formaPagamento])

  useEffect(() => {
    buscarProdutos()

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  async function buscarProdutos() {
    setCarregando(true)
    const { data, error } = await supabase
      .from('produtos')
      .select('*')
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: false })

    if (!error && data) {
      setProdutos(data)
    }
    setCarregando(false)
  }

  function voltarParaLoja() {
    setCarrinhoAberto(false)
    setPainelAdminAberto(false)
    setCategoriaAtiva('Todos')
    setBusca('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function adicionarAoCarrinho(produto) {
    setCarrinho((prev) => {
      const existente = prev.find((item) => item.id === produto.id)
      if (existente) {
        return prev.map((item) =>
          item.id === produto.id ? { ...item, qtd: item.qtd + 1 } : item
        )
      }
      return [...prev, { ...produto, qtd: 1 }]
    })
  }

  function finalizarComProduto(produto) {
    setCarrinho((prev) => {
      const existente = prev.find((item) => item.id === produto.id)
      if (existente) {
        return prev
      }
      return [...prev, { ...produto, qtd: 1 }]
    })
    setProdutoZoom(null)
    setCarrinhoAberto(true)
  }

  function alterarQtdCarrinho(id, delta) {
    setCarrinho((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, qtd: item.qtd + delta } : item
        )
        .filter((item) => item.qtd > 0)
    )
  }

  function removerItemCarrinho(id) {
    setCarrinho((prev) => prev.filter((item) => item.id !== id))
  }

  const totalItensCarrinho = carrinho.reduce((acc, item) => acc + item.qtd, 0)
  const totalValorCarrinho = carrinho.reduce(
    (acc, item) => acc + Number(item.preco) * item.qtd,
    0
  )

  function finalizarPedidoWhatsApp() {
    if (carrinho.length === 0) return

    const linhasItens = carrinho
      .map((item) => {
        const codigoParte = item.codigo ? `[Cód: ${item.codigo}] ` : ''
        return `• ${item.qtd}x ${codigoParte}${item.nome} — ${formatarMoeda(
          Number(item.preco) * item.qtd
        )}`
      })
      .join('\n')

    const mensagem = [
      'Olá, ALTTO! Gostaria de fazer o seguinte pedido pelo catálogo:',
      '',
      linhasItens,
      '',
      `Total: ${formatarMoeda(totalValorCarrinho)}`,
      `Entrega: ${cidadeEntrega} (consulte taxas)`,
      `Pagamento: ${formaPagamento}`,
    ].join('\n')

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      mensagem
    )}`
    window.open(url, '_blank')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setEntrando(true)
    setErroLogin('')

    const { error } = await supabase.auth.signInWithPassword({
      email: emailLogin.trim(),
      password: senhaLogin,
    })

    if (error) {
      setErroLogin(error.message || 'E-mail ou senha inválidos.')
    } else {
      setModalLoginAberto(false)
      setPainelAdminAberto(true)
      setEmailLogin('')
      setSenhaLogin('')
    }
    setEntrando(false)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    setPainelAdminAberto(false)
  }

  function limparFormulario() {
    setEditandoId(null)
    setCodigoForm('')
    setNomeForm('')
    setCategoriaForm('Vinhos')
    setPrecoForm('')
    setVersoForm('')
    setImagemUrlForm('')
    setArquivoFoto(null)
  }

  function iniciarEdicao(produto) {
    setEditandoId(produto.id)
    setCodigoForm(produto.codigo || '')
    setNomeForm(produto.nome)
    setCategoriaForm(produto.categoria || 'Vinhos')
    setPrecoForm(String(produto.preco))
    setVersoForm(produto.verso_info || '')
    setImagemUrlForm(produto.imagem_url || '')
    setArquivoFoto(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function salvarProduto(e) {
    e.preventDefault()
    if (!nomeForm.trim() || !precoForm) return
    setSalvandoProduto(true)

    try {
      let urlFinalImagem = imagemUrlForm

      if (arquivoFoto) {
        const extensao = arquivoFoto.name.split('.').pop()
        const nomeArquivo = `${Date.now()}-${Math.random()
          .toString(36)
          .substring(2, 8)}.${extensao}`

        const { error: uploadError } = await supabase.storage
          .from('produtos-imagens')
          .upload(nomeArquivo, arquivoFoto, { upsert: true })

        if (uploadError) throw uploadError

        const { data: publicUrlData } = supabase.storage
          .from('produtos-imagens')
          .getPublicUrl(nomeArquivo)

        urlFinalImagem = publicUrlData.publicUrl
      }

      const dadosProduto = {
        codigo: codigoForm.trim(),
        nome: nomeForm.trim(),
        categoria: categoriaForm,
        preco: Number(String(precoForm).replace(',', '.')),
        verso_info: versoForm.trim(),
        imagem_url: urlFinalImagem,
      }

      if (editandoId) {
        const { error } = await supabase
          .from('produtos')
          .update(dadosProduto)
          .eq('id', editandoId)
        if (error) throw error
      } else {
        const { error } = await supabase.from('produtos').insert([dadosProduto])
        if (error) throw error
      }

      limparFormulario()
      await buscarProdutos()
    } catch (err) {
      alert('Erro ao salvar produto: ' + err.message)
    } finally {
      setSalvandoProduto(false)
    }
  }

  async function excluirProduto(id) {
    if (!window.confirm('Tem certeza que deseja excluir este produto?')) return
    const { error } = await supabase.from('produtos').delete().eq('id', id)
    if (!error) {
      await buscarProdutos()
    }
  }

  const produtosFiltrados = produtos.filter((p) => {
    const bateCategoria =
      categoriaAtiva === 'Todos' || p.categoria === categoriaAtiva
    const termo = busca.toLowerCase()
    const bateBusca =
      p.nome.toLowerCase().includes(termo) ||
      (p.codigo || '').toLowerCase().includes(termo) ||
      (p.verso_info || '').toLowerCase().includes(termo)
    return bateCategoria && bateBusca
  })

  const temFiltroAtivo = categoriaAtiva !== 'Todos' || busca.trim() !== ''

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6] text-[#2B2B2B] overflow-x-hidden">
      {!idadeConfirmada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#F9F8F6] rounded-3xl p-6 sm:p-7 shadow-2xl border border-[#4A1525]/20 text-center space-y-5">
            <div className="flex justify-center">
              <img
                src="/logo-altto.png"
                alt="ALTTO Curadoria de Vinhos e Perfumaria"
                className="h-24 w-auto object-contain mix-blend-multiply"
              />
            </div>

            <div className="space-y-2">
              <h2 className="text-lg sm:text-xl font-semibold text-[#4A1525]">
                Confirmação de idade
              </h2>
              <p className="text-sm text-[#2B2B2B] leading-relaxed">
                Este catálogo comercializa bebidas destinadas a maiores de 18 anos
              </p>
            </div>

            {acessoBloqueado ? (
              <div className="space-y-4">
                <p className="text-xs text-[#4A1525] bg-[#D5E1D9]/60 rounded-2xl p-3.5 leading-relaxed">
                  A navegação neste catálogo é permitida apenas para maiores de 18 anos.
                </p>
                <button
                  type="button"
                  onClick={() => setAcessoBloqueado(false)}
                  className="w-full py-3 px-4 rounded-xl border border-[#4A1525]/30 bg-white text-[#2B2B2B] text-sm font-medium hover:bg-[#D5E1D9]/30 transition"
                >
                  Voltar
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setAcessoBloqueado(true)}
                  className="w-full py-3 px-4 rounded-xl border border-[#4A1525]/25 bg-white text-[#2B2B2B] text-sm font-medium hover:bg-[#D5E1D9]/30 transition"
                >
                  Sou menor de 18 anos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAcessoBloqueado(false)
                    setIdadeConfirmada(true)
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#4A1525] text-[#F9F8F6] text-sm font-medium hover:bg-[#3a101d] transition shadow-md"
                >
                  Tenho 18 anos ou mais
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-[#F9F8F6]/95 backdrop-blur border-b border-[#4A1525]/15">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="w-10 sm:w-12 shrink-0" />

          <button
            onClick={() => {
              setPainelAdminAberto(false)
              setCategoriaAtiva('Todos')
              setBusca('')
            }}
            className="flex-1 flex items-center justify-center focus:outline-none py-0.5"
            title="ALTTO — Início"
          >
            <img
              src="/logo-altto.png"
              alt="ALTTO Curadoria de Vinhos e Perfumaria"
              className="h-28 sm:h-36 md:h-40 w-auto max-w-[260px] sm:max-w-[350px] object-contain mix-blend-multiply"
            />
          </button>

          <button
            onClick={() => setCarrinhoAberto(true)}
            className="relative p-2.5 sm:p-3 rounded-full bg-[#4A1525] text-[#F9F8F6] hover:bg-[#3a101d] transition shadow-sm shrink-0"
            aria-label="Abrir carrinho"
          >
            <ShoppingBag className="w-5 h-5" />
            {totalItensCarrinho > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#D5E1D9] text-[#2B2B2B] text-xs font-bold flex items-center justify-center border border-[#4A1525]/25">
                {totalItensCarrinho}
              </span>
            )}
          </button>
        </div>

        {!painelAdminAberto && (
          <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#2B2B2B]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por código, vinho, perfumaria, cosmético ou embalagem..."
                className="w-full pl-10 pr-9 py-2 text-sm rounded-full bg-white border border-[#4A1525]/15 focus:outline-none focus:border-[#4A1525]"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#2B2B2B]/50 hover:text-[#4A1525]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
              {CATEGORIAS.map((cat) => {
                const ativa = categoriaAtiva === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setCategoriaAtiva(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs whitespace-nowrap transition shrink-0 ${
                      ativa
                        ? 'bg-[#4A1525] text-[#F9F8F6] font-medium'
                        : 'bg-white text-[#2B2B2B] border border-[#4A1525]/15 hover:bg-[#D5E1D9]/40'
                    }`}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {painelAdminAberto && session ? (
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#4A1525]/15">
              <div>
                <h2 className="text-lg font-semibold text-[#4A1525]">
                  Painel Administrativo ALTTO
                </h2>
                <p className="text-xs text-[#2B2B2B]/70">
                  Adicione, edite fotos e gerencie os itens do catálogo.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPainelAdminAberto(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#D5E1D9] text-[#2B2B2B] hover:opacity-90"
                >
                  Ver Catálogo
                </button>
                <button
                  onClick={handleLogout}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#2B2B2B] text-white flex items-center gap-1.5 hover:opacity-90"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair
                </button>
              </div>
            </div>

            <form
              onSubmit={salvarProduto}
              className="bg-white p-5 rounded-2xl border border-[#4A1525]/15 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-[#4A1525]">
                  {editandoId ? 'Editar Produto' : 'Novo Produto'}
                </h3>
                {editandoId && (
                  <button
                    type="button"
                    onClick={limparFormulario}
                    className="text-xs text-[#4A1525] underline"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Código do produto
                  </label>
                  <input
                    type="text"
                    value={codigoForm}
                    onChange={(e) => setCodigoForm(e.target.value)}
                    placeholder="Ex: VIN-001"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nome do produto *
                  </label>
                  <input
                    type="text"
                    required
                    value={nomeForm}
                    onChange={(e) => setNomeForm(e.target.value)}
                    placeholder="Ex: Cordero con Piel de Lobo Malbec"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Categoria *
                  </label>
                  <select
                    value={categoriaForm}
                    onChange={(e) => setCategoriaForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm bg-white focus:outline-none focus:border-[#4A1525]"
                  >
                    {CATEGORIAS.filter((c) => c !== 'Todos').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Preço (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={precoForm}
                    onChange={(e) => setPrecoForm(e.target.value)}
                    placeholder="Ex: 65.00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Ficha completa / detalhes do produto (exibida ao dar zoom)
                </label>
                <textarea
                  rows={4}
                  value={versoForm}
                  onChange={(e) => setVersoForm(e.target.value)}
                  placeholder="Ex: Uva Malbec • Mendoza, Argentina • Notas de frutas vermelhas maduras e toque de baunilha. Harmoniza com carnes grelhadas."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Foto do produto (quadrada)
                </label>
                <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl border border-dashed border-[#4A1525]/40 bg-[#F9F8F6] cursor-pointer hover:bg-[#D5E1D9]/30 transition text-sm">
                  <Upload className="w-4 h-4 text-[#4A1525]" />
                  <span>
                    {arquivoFoto
                      ? arquivoFoto.name
                      : imagemUrlForm
                      ? 'Trocar foto atual'
                      : 'Escolher foto da galeria ou câmera'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setArquivoFoto(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={salvandoProduto}
                className="w-full py-3 rounded-xl bg-[#4A1525] text-[#F9F8F6] font-medium text-sm hover:bg-[#3a101d] transition disabled:opacity-60"
              >
                {salvandoProduto
                  ? 'Salvando...'
                  : editandoId
                  ? 'Salvar Alterações'
                  : 'Cadastrar Produto'}
              </button>
            </form>

            <div className="space-y-3">
              <h3 className="font-semibold text-[#4A1525]">
                Produtos Cadastrados ({produtos.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {produtos.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-[#4A1525]/15"
                  >
                    <div className="w-16 h-16 rounded-xl bg-[#F9F8F6] overflow-hidden shrink-0 flex items-center justify-center border border-[#2B2B2B]/10">
                      {prod.imagem_url ? (
                        <img
                          src={prod.imagem_url}
                          alt={prod.nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-[#2B2B2B]/30" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {prod.nome}
                      </p>
                      <p className="text-xs text-[#2B2B2B]/60">
                        {prod.codigo ? `Cód: ${prod.codigo} • ` : ''}
                        {prod.categoria}
                      </p>
                      <p className="text-sm font-semibold text-[#4A1525]">
                        {formatarMoeda(prod.preco)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => iniciarEdicao(prod)}
                        className="p-2 rounded-lg bg-[#D5E1D9]/60 text-[#2B2B2B] hover:bg-[#D5E1D9]"
                        title="Editar"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => excluirProduto(prod.id)}
                        className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {carregando ? (
              <div className="text-center py-14 text-sm text-[#2B2B2B]/60">
                Carregando curadoria ALTTO...
              </div>
            ) : produtosFiltrados.length === 0 ? (
              <div className="text-center py-14 space-y-3">
                <div className="space-y-1">
                  <p className="text-base font-medium text-[#4A1525]">
                    Nenhum item encontrado
                  </p>
                  <p className="text-xs text-[#2B2B2B]/60">
                    Tente limpar a busca ou selecionar outra categoria.
                  </p>
                </div>
                {temFiltroAtivo && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoriaAtiva('Todos')
                      setBusca('')
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A1525] text-[#F9F8F6] text-xs font-medium hover:bg-[#3a101d] transition"
                  >
                    <X className="w-3.5 h-3.5" />
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {produtosFiltrados.map((produto) => {
                  const noCarrinho = carrinho.find((c) => c.id === produto.id)

                  return (
                    <div
                      key={produto.id}
                      className="flex flex-col bg-white rounded-2xl border border-[#4A1525]/12 overflow-hidden shadow-xs"
                    >
                      <div
                        onClick={() => setProdutoZoom(produto)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            setProdutoZoom(produto)
                          }
                        }}
                        className="aspect-square w-full relative bg-[#F9F8F6] cursor-zoom-in group overflow-hidden"
                      >
                        {produto.imagem_url ? (
                          <img
                            src={produto.imagem_url}
                            alt={produto.nome}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[#2B2B2B]/30 p-4 text-center">
                            <ImageIcon className="w-8 h-8 mb-1" />
                            <span className="text-[11px]">Sem foto</span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setProdutoZoom(produto)
                          }}
                          aria-label="Ampliar e ver detalhes do produto"
                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#4A1525] text-[#F9F8F6] flex items-center justify-center shadow-md hover:scale-105 transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                        <div
                          onClick={() => setProdutoZoom(produto)}
                          className="cursor-pointer"
                        >
                          {produto.codigo && (
                            <p className="text-[10px] font-medium uppercase tracking-wider text-[#2B2B2B]/60 mb-0.5">
                              Cód: {produto.codigo}
                            </p>
                          )}
                          <h3 className="text-xs sm:text-sm font-medium text-[#2B2B2B] line-clamp-2 leading-snug">
                            {produto.nome}
                          </h3>
                          <p className="text-sm sm:text-base font-semibold text-[#4A1525] mt-1">
                            {formatarMoeda(produto.preco)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => adicionarAoCarrinho(produto)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                            noCarrinho
                              ? 'bg-[#D5E1D9] text-[#2B2B2B]'
                              : 'bg-[#4A1525] text-[#F9F8F6] hover:bg-[#3a101d]'
                          }`}
                        >
                          {noCarrinho ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              No carrinho ({noCarrinho.qtd})
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5" />
                              Adicionar
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </main>

      {produtoZoom && (
        <div
          onClick={() => setProdutoZoom(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl h-[93vh] sm:h-[92vh] bg-[#F9F8F6] rounded-3xl overflow-hidden shadow-2xl border-2 border-[#D5E1D9]/80 flex flex-col"
          >
            <div className="relative flex-1 min-h-0 w-full bg-[#1a1516] flex items-center justify-center">
              {produtoZoom.imagem_url ? (
                <img
                  src={produtoZoom.imagem_url}
                  alt={produtoZoom.nome}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-white/40">
                  <ImageIcon className="w-12 h-12 mb-2" />
                  <span className="text-xs">Sem foto</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setProdutoZoom(null)}
                aria-label="Fechar zoom"
                className="absolute top-3.5 right-3.5 z-10 w-10 h-10 rounded-full bg-[#4A1525] text-[#F9F8F6] flex items-center justify-center shadow-lg border border-white/20 hover:bg-[#3a101d] transition"
              >
                <X className="w-5 h-5" />
              </button>

              <span className="absolute bottom-3.5 left-3.5 text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#D5E1D9] text-[#2B2B2B] font-medium shadow-xs">
                {produtoZoom.categoria}
              </span>
            </div>

            <div className="p-4 sm:p-5 bg-[#F9F8F6] border-t border-[#4A1525]/15 space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-4">
                <div>
                  {produtoZoom.codigo && (
                    <p className="text-xs font-medium text-[#2B2B2B]/60 mb-0.5">
                      Código: {produtoZoom.codigo}
                    </p>
                  )}
                  <h2 className="text-base sm:text-xl font-semibold text-[#2B2B2B] leading-snug">
                    {produtoZoom.nome}
                  </h2>
                </div>
                <span className="text-base sm:text-xl font-bold text-[#4A1525] shrink-0">
                  {formatarMoeda(produtoZoom.preco)}
                </span>
              </div>

              <div className="bg-white p-3.5 rounded-2xl border border-[#4A1525]/10 h-24 sm:h-28 overflow-y-scroll">
                <p className="text-sm text-[#2B2B2B]/90 leading-relaxed whitespace-pre-line">
                  {produtoZoom.verso_info ||
                    'Curadoria exclusiva ALTTO. Adicione ao carrinho para finalizar seu pedido pelo WhatsApp.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    adicionarAoCarrinho(produtoZoom)
                    setProdutoZoom(null)
                  }}
                  className="w-full py-2.5 px-2.5 rounded-xl border border-[#4A1525]/30 bg-white text-[#4A1525] font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-[#D5E1D9]/30 transition whitespace-nowrap"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Adicionar ao carrinho</span>
                </button>

                <button
                  type="button"
                  onClick={() => finalizarComProduto(produtoZoom)}
                  className="w-full py-2.5 px-2.5 rounded-xl bg-[#4A1525] text-[#F9F8F6] font-medium text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-[#3a101d] transition shadow-md whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>Finalizar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="border-t border-[#4A1525]/15 bg-[#F9F8F6] shrink-0">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              if (session) {
                setPainelAdminAberto(!painelAdminAberto)
              } else {
                setModalLoginAberto(true)
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#4A1525] border border-[#4A1525]/20 text-xs font-medium hover:bg-[#D5E1D9]/30 transition shrink-0"
            title="Área Administrativa"
          >
            <Lock className="w-3 h-3" />
            <span>Admin</span>
          </button>
        </div>
      </footer>

      {carrinhoAberto && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#F9F8F6] h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[#4A1525]/10 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#4A1525]" />
                <h2 className="font-semibold text-[#4A1525]">Seu Pedido</h2>
              </div>
              <button
                onClick={() => setCarrinhoAberto(false)}
                className="p-1.5 rounded-full hover:bg-[#F9F8F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {carrinho.length === 0 ? (
                <div className="text-center py-12 space-y-4">
                  <p className="text-sm text-[#2B2B2B]/60">
                    Seu carrinho está vazio.
                  </p>
                  <button
                    type="button"
                    onClick={voltarParaLoja}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#4A1525]/30 bg-white text-[#4A1525] text-xs font-medium hover:bg-[#D5E1D9]/30 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar à loja</span>
                  </button>
                </div>
              ) : (
                carrinho.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2.5 bg-white p-3 rounded-2xl border border-[#4A1525]/10"
                  >
                    <div className="w-14 h-14 rounded-xl bg-[#F9F8F6] overflow-hidden shrink-0">
                      {item.imagem_url && (
                        <img
                          src={item.imagem_url}
                          alt={item.nome}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {item.codigo && (
                        <p className="text-[10px] font-medium text-[#2B2B2B]/60">
                          Cód: {item.codigo}
                        </p>
                      )}
                      <p className="text-xs font-medium truncate">
                        {item.nome}
                      </p>
                      <p className="text-sm font-semibold text-[#4A1525]">
                        {formatarMoeda(Number(item.preco) * item.qtd)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center gap-1.5 bg-[#F9F8F6] rounded-xl px-2 py-1 border border-[#2B2B2B]/10">
                        <button
                          type="button"
                          onClick={() => alterarQtdCarrinho(item.id, -1)}
                          className="w-6 h-6 flex items-center justify-center font-bold text-[#4A1525]"
                        >
                          -
                        </button>
                        <span className="text-xs font-semibold min-w-4 text-center">
                          {item.qtd}
                        </span>
                        <button
                          type="button"
                          onClick={() => alterarQtdCarrinho(item.id, 1)}
                          className="w-6 h-6 flex items-center justify-center font-bold text-[#4A1525]"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removerItemCarrinho(item.id)}
                        aria-label={`Excluir ${item.nome} do carrinho`}
                        title="Excluir produto"
                        className="p-2 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {carrinho.length > 0 && (
              <div className="p-4 bg-white border-t border-[#4A1525]/10 space-y-3">
                <div className="rounded-xl bg-[#D5E1D9]/45 px-3 py-2 text-[11px] text-[#2B2B2B] leading-snug">
                  Entregas: Londrina, Ibiporã e Cambé (consulte taxas)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#2B2B2B]/70 mb-1">
                      Cidade de Entrega
                    </label>
                    <select
                      value={cidadeEntrega}
                      onChange={(e) => setCidadeEntrega(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#2B2B2B]/20 text-xs bg-[#F9F8F6]"
                    >
                      <option value="Londrina">Londrina</option>
                      <option value="Ibiporã">Ibiporã</option>
                      <option value="Cambé">Cambé</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#2B2B2B]/70 mb-1">
                      Condição de Pagamento
                    </label>
                    <select
                      value={formaPagamento}
                      onChange={(e) => setFormaPagamento(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#2B2B2B]/20 text-xs bg-[#F9F8F6]"
                    >
                      <option value="PIX">PIX</option>
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="Débito">Débito</option>
                      <option value="Crédito à vista">Crédito à vista</option>
                      <option value="Parcelado (consulte taxas)">
                        Parcelado (consulte taxas)
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm text-[#2B2B2B]/80">Total</span>
                  <span className="text-lg font-bold text-[#4A1525]">
                    {formatarMoeda(totalValorCarrinho)}
                  </span>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={finalizarPedidoWhatsApp}
                    className="w-full py-3.5 rounded-xl bg-[#4A1525] text-[#F9F8F6] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#3a101d] transition shadow-md"
                  >
                    <Send className="w-4 h-4" />
                    Enviar pedido no WhatsApp
                  </button>

                  <button
                    type="button"
                    onClick={voltarParaLoja}
                    className="w-full py-2.5 rounded-xl border border-[#4A1525]/30 bg-[#F9F8F6] text-[#4A1525] font-medium text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#D5E1D9]/30 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Voltar à loja</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {modalLoginAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-xl border border-[#4A1525]/15 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-[#4A1525]">Acesso Admin</h2>
              <button
                onClick={() => setModalLoginAberto(false)}
                className="p-1 rounded-full hover:bg-[#F9F8F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogin} autoComplete="off" className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">E-mail</label>
                <input
                  type="email"
                  name="admin_email_login"
                  autoComplete="off"
                  required
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Senha</label>
                <input
                  type="password"
                  name="admin_senha_login"
                  autoComplete="current-password"
                  required
                  value={senhaLogin}
                  onChange={(e) => setSenhaLogin(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                />
              </div>

              {erroLogin && (
                <p className="text-xs text-red-600">{erroLogin}</p>
              )}

              <button
                type="submit"
                disabled={entrando}
                className="w-full py-2.5 rounded-xl bg-[#4A1525] text-[#F9F8F6] text-sm font-medium hover:bg-[#3a101d] transition disabled:opacity-60"
              >
                {entrando ? 'Entrando...' : 'Entrar'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}