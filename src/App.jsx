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
} from 'lucide-react'
import { supabase } from './lib/supabase'

const CATEGORIAS = ['Todos', 'Vinhos', 'Perfumaria', 'Cosméticos', 'Embalagens']
const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '5543984921161'

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

export default function App() {
  const [produtos, setProdutos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [categoriaAtiva, setCategoriaAtiva] = useState('Todos')
  const [busca, setBusca] = useState('')
  const [produtoZoom, setProdutoZoom] = useState(null)

  // Carrinho
  const [carrinho, setCarrinho] = useState([])
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [cidadeEntrega, setCidadeEntrega] = useState('Londrina')
  const [formaPagamento, setFormaPagamento] = useState('PIX')

  // Admin & Autenticação
  const [session, setSession] = useState(null)
  const [modalLoginAberto, setModalLoginAberto] = useState(false)
  const [painelAdminAberto, setPainelAdminAberto] = useState(false)
  const [emailLogin, setEmailLogin] = useState('')
  const [senhaLogin, setSenhaLogin] = useState('')
  const [erroLogin, setErroLogin] = useState('')
  const [entrando, setEntrando] = useState(false)

  // Formulário de Produto (Admin)
  const [editandoId, setEditandoId] = useState(null)
  const [nomeForm, setNomeForm] = useState('')
  const [categoriaForm, setCategoriaForm] = useState('Vinhos')
  const [precoForm, setPrecoForm] = useState('')
  const [versoForm, setVersoForm] = useState('')
  const [statusForm, setStatusForm] = useState('Disponível')
  const [imagemUrlForm, setImagemUrlForm] = useState('')
  const [arquivoFoto, setArquivoFoto] = useState(null)
  const [salvandoProduto, setSalvandoProduto] = useState(false)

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

  // Funções do Carrinho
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

  function alterarQtdCarrinho(id, delta) {
    setCarrinho((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, qtd: item.qtd + delta } : item
        )
        .filter((item) => item.qtd > 0)
    )
  }

  const totalItensCarrinho = carrinho.reduce((acc, item) => acc + item.qtd, 0)
  const totalValorCarrinho = carrinho.reduce(
    (acc, item) => acc + Number(item.preco) * item.qtd,
    0
  )

  function finalizarPedidoWhatsApp() {
    if (carrinho.length === 0) return

    const linhasItens = carrinho
      .map(
        (item) =>
          `• ${item.qtd}x ${item.nome} — ${formatarMoeda(
            Number(item.preco) * item.qtd
          )}`
      )
      .join('\n')

    const mensagem = [
      'Olá, *ALTTO*! Gostaria de fazer o seguinte pedido pelo catálogo:',
      '',
      linhasItens,
      '',
      `*Total:* ${formatarMoeda(totalValorCarrinho)}`,
      `*Entrega:* ${cidadeEntrega} (consultar taxa de entrega)`,
      `*Pagamento:* ${formaPagamento}`,
    ].join('\n')

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      mensagem
    )}`
    window.open(url, '_blank')
  }

  // Funções de Login e Admin
  async function handleLogin(e) {
    e.preventDefault()
    setEntrando(true)
    setErroLogin('')

    const { error } = await supabase.auth.signInWithPassword({
      email: emailLogin.trim(),
      password: senhaLogin,
    })

    if (error) {
      setErroLogin('E-mail ou senha inválidos.')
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
    setNomeForm('')
    setCategoriaForm('Vinhos')
    setPrecoForm('')
    setVersoForm('')
    setStatusForm('Disponível')
    setImagemUrlForm('')
    setArquivoFoto(null)
  }

  function iniciarEdicao(produto) {
    setEditandoId(produto.id)
    setNomeForm(produto.nome)
    setCategoriaForm(produto.categoria || 'Vinhos')
    setPrecoForm(String(produto.preco))
    setVersoForm(produto.verso_info || '')
    setStatusForm(produto.status || 'Disponível')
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
        nome: nomeForm.trim(),
        categoria: categoriaForm,
        preco: Number(String(precoForm).replace(',', '.')),
        verso_info: versoForm.trim(),
        status: statusForm,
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

  // Produtos visíveis na vitrine pública
  const produtosFiltrados = produtos.filter((p) => {
    if (!painelAdminAberto && p.status === 'Oculto') return false
    const bateCategoria =
      categoriaAtiva === 'Todos' || p.categoria === categoriaAtiva
    const bateBusca =
      p.nome.toLowerCase().includes(busca.toLowerCase()) ||
      (p.verso_info || '').toLowerCase().includes(busca.toLowerCase())
    return bateCategoria && bateBusca
  })

  const temFiltroAtivo = categoriaAtiva !== 'Todos' || busca.trim() !== ''

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6] text-[#2B2B2B]">
      {/* Cabeçalho com Logo Oficial em Destaque Real */}
      <header className="sticky top-0 z-30 bg-[#F9F8F6]/95 backdrop-blur border-b border-[#4A1525]/15">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2">
          <div className="w-10 sm:w-12 shrink-0" />

          <button
            onClick={() => {
              setPainelAdminAberto(false)
              setCategoriaAtiva('Todos')
              setBusca('')
            }}
            className="flex-1 flex items-center justify-center focus:outline-none overflow-hidden py-1"
            title="ALTTO — Início"
          >
            <img
              src="/logo-altto.png"
              alt="ALTTO Curadoria de Vinhos e Perfumaria"
              className="h-28 sm:h-36 md:h-40 w-auto max-w-[270px] sm:max-w-[360px] object-contain scale-115 sm:scale-110"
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

        {/* Barra de Busca e Categorias (Vitrine) */}
        {!painelAdminAberto && (
          <div className="max-w-6xl mx-auto px-4 pb-3 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#2B2B2B]/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar vinho, perfumaria, cosmético ou embalagem..."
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

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {CATEGORIAS.map((cat) => {
                const ativa = categoriaAtiva === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setCategoriaAtiva(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm whitespace-nowrap transition ${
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

      {/* Conteúdo Principal */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {painelAdminAberto && session ? (
          /* PAINEL ADMIN (GERENCIAMENTO PELO CELULAR OU PC) */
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

            {/* Formulário de Cadastro / Edição */}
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

                <div>
                  <label className="block text-xs font-medium mb-1">
                    Visibilidade no catálogo
                  </label>
                  <select
                    value={statusForm}
                    onChange={(e) => setStatusForm(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm bg-white focus:outline-none focus:border-[#4A1525]"
                  >
                    <option value="Disponível">Disponível (Visível)</option>
                    <option value="Oculto">Oculto (Rascunho)</option>
                  </select>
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

            {/* Lista de Produtos Cadastrados */}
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
                      <div className="flex items-center gap-1.5">
                        <p className="font-medium text-sm truncate">
                          {prod.nome}
                        </p>
                        {prod.status === 'Oculto' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#2B2B2B]/10 text-[#2B2B2B]">
                            Oculto
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#2B2B2B]/60">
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
          /* VITRINE PÚBLICA COM CARDS QUADRADOS E ZOOM AO CLICAR */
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
                      {/* Área Quadrada com Zoom ao Clicar */}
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

                        {/* Botão + no canto superior direito para abrir o zoom */}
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

                      {/* Rodapé do Card: Nome, Preço e Adicionar */}
                      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                        <div
                          onClick={() => setProdutoZoom(produto)}
                          className="cursor-pointer"
                        >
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

      {/* Modal de Zoom e Informações Completas do Produto */}
      {produtoZoom && (
        <div
          onClick={() => setProdutoZoom(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#F9F8F6] rounded-3xl overflow-hidden shadow-2xl border border-[#4A1525]/15 my-auto"
          >
            <div className="relative aspect-square w-full bg-white">
              {produtoZoom.imagem_url ? (
                <img
                  src={produtoZoom.imagem_url}
                  alt={produtoZoom.nome}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-[#2B2B2B]/30">
                  <ImageIcon className="w-12 h-12 mb-2" />
                  <span className="text-xs">Sem foto</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setProdutoZoom(null)}
                aria-label="Fechar zoom"
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-[#4A1525] text-[#F9F8F6] flex items-center justify-center shadow-lg hover:bg-[#3a101d] transition"
              >
                <X className="w-5 h-5" />
              </button>

              <span className="absolute bottom-3.5 left-3.5 text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-[#D5E1D9] text-[#2B2B2B] font-medium shadow-xs">
                {produtoZoom.categoria}
              </span>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-lg sm:text-xl font-semibold text-[#2B2B2B] leading-snug">
                  {produtoZoom.nome}
                </h2>
                <span className="text-lg sm:text-xl font-bold text-[#4A1525] shrink-0">
                  {formatarMoeda(produtoZoom.preco)}
                </span>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#4A1525]/10 max-h-48 overflow-y-auto">
                <p className="text-sm text-[#2B2B2B]/90 leading-relaxed whitespace-pre-line">
                  {produtoZoom.verso_info ||
                    'Curadoria exclusiva ALTTO. Adicione ao carrinho para finalizar seu pedido pelo WhatsApp.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  adicionarAoCarrinho(produtoZoom)
                  setProdutoZoom(null)
                }}
                className="w-full py-3.5 rounded-xl bg-[#4A1525] text-[#F9F8F6] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#3a101d] transition shadow-md"
              >
                <ShoppingBag className="w-4 h-4" />
                Adicionar ao carrinho
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rodapé: Apenas Logo Aumentada e Acesso Admin */}
      <footer className="border-t border-[#4A1525]/15 bg-[#F9F8F6] shrink-0">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="overflow-hidden flex items-center">
            <img
              src="/logo-altto.png"
              alt="ALTTO"
              className="h-14 sm:h-16 w-auto max-w-[180px] sm:max-w-[220px] object-contain scale-115 origin-left"
            />
          </div>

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

      {/* Gaveta Lateral do Carrinho */}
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
                <div className="text-center py-16 text-sm text-[#2B2B2B]/60">
                  Seu carrinho está vazio.
                </div>
              ) : (
                carrinho.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-[#4A1525]/10"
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
                      <p className="text-xs font-medium truncate">
                        {item.nome}
                      </p>
                      <p className="text-sm font-semibold text-[#4A1525]">
                        {formatarMoeda(Number(item.preco) * item.qtd)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 bg-[#F9F8F6] rounded-xl px-2 py-1 border border-[#2B2B2B]/10">
                      <button
                        onClick={() => alterarQtdCarrinho(item.id, -1)}
                        className="w-6 h-6 flex items-center justify-center font-bold text-[#4A1525]"
                      >
                        -
                      </button>
                      <span className="text-xs font-semibold min-w-4 text-center">
                        {item.qtd}
                      </span>
                      <button
                        onClick={() => alterarQtdCarrinho(item.id, 1)}
                        className="w-6 h-6 flex items-center justify-center font-bold text-[#4A1525]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {carrinho.length > 0 && (
              <div className="p-4 bg-white border-t border-[#4A1525]/10 space-y-3">
                <div className="rounded-xl bg-[#D5E1D9]/45 px-3 py-2 text-[11px] text-[#2B2B2B] leading-snug">
                  <span className="font-semibold text-[#4A1525]">
                    Entregas locais:
                  </span>{' '}
                  Londrina, Ibiporã e Cambé — {cidadeEntrega} (consultar taxa de entrega).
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
                      <option value="Londrina">Londrina (consultar taxa de entrega)</option>
                      <option value="Ibiporã">Ibiporã (consultar taxa de entrega)</option>
                      <option value="Cambé">Cambé (consultar taxa de entrega)</option>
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

                <button
                  type="button"
                  onClick={finalizarPedidoWhatsApp}
                  className="w-full py-3.5 rounded-xl bg-[#4A1525] text-[#F9F8F6] font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#3a101d] transition shadow-md"
                >
                  <Send className="w-4 h-4" />
                  Enviar pedido no WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Login Administrativo */}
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

            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">E-mail</label>
                <input
                  type="email"
                  required
                  value={emailLogin}
                  onChange={(e) => setEmailLogin(e.target.value)}
                  placeholder="ovinin8@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2B2B]/20 text-sm focus:outline-none focus:border-[#4A1525]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Senha</label>
                <input
                  type="password"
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