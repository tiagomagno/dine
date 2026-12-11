'use client';

/**
 * Blocos visuais da vitrine da loja pública (spec .spec/features/loja-online).
 * Estrutura inspirada na referência estudada (barra de oferta, menu fixo,
 * banner principal, selos, "Mais Pedidos", cards com foto grande, rodapé),
 * mas 100% dirigida pelos dados do estabelecimento: cor via `--brand`,
 * textos/imagens dos banners e configurações — nenhum dado inventado.
 */

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, BookOpen, Clock, Facebook, Globe, Home, Instagram, Music2, Search, Beef, Beer, ChevronLeft, ChevronRight, Coffee, Copy, CupSoda, Drumstick, Fish, IceCream, Info, MapPin, Martini, MessageCircle, Phone, PlayCircle, Pizza, Plus, Popcorn, Receipt, Salad, Sandwich, ShoppingBag, Soup, Sparkles, Star, UtensilsCrossed, X } from 'lucide-react';
import { resolverVideo } from './ProdutoMidia';
import type { LinkRede } from '@/lib/redesSociais';
import { DIAS_SEMANA_LABEL, type HorariosSemana } from '@/lib/horario';

import { nomeMesa } from '@/lib/mesa';
export interface BannerLoja {
    id: string;
    imagemUrl: string;
    titulo?: string;
    subtitulo?: string;
    cupomCodigo?: string;
    /** 'produto:<id>' abre o produto; link http(s) não é usado no banner principal */
    linkUrl?: string;
}

const formatBRL = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

/* ─── Barra de oferta (cupom) ─────────────────────────────────────────── */

export function BarraOferta({ banner, onCopiar }: { banner: BannerLoja; onCopiar: (codigo: string) => void }) {
    const [fechada, setFechada] = useState(false);
    if (fechada || !banner.cupomCodigo) return null;
    return (
        <div className="relative bg-[var(--brand)] text-white text-xs sm:text-sm font-semibold">
            <div className="max-w-7xl mx-auto px-10 py-2 flex items-center justify-center gap-2 text-center">
                <span className="truncate">{banner.titulo || 'Oferta da casa'}: use o cupom <strong>{banner.cupomCodigo}</strong></span>
                <button onClick={() => onCopiar(banner.cupomCodigo!)} className="shrink-0 underline underline-offset-2 hover:opacity-80">
                    Copiar cupom
                </button>
            </div>
            <button onClick={() => setFechada(true)} aria-label="Fechar oferta" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:opacity-80">
                <X className="w-4 h-4" />
            </button>
        </div>
    );
}

/* ─── Menu fixo ───────────────────────────────────────────────────────── */

export function MenuLoja(props: {
    nomeLoja: string;
    logoUrl: string;
    iniciais: string;
    aberto: boolean;
    textoStatus: string;
    tempoMedio?: string;
    itensSacola: number;
    totalSacola: number;
    onAbrirSacola: () => void;
    comandaPedidos?: number;
    onAbrirComanda?: () => void;
    onAbrirContato: () => void;
    /** Linha extra só no celular, logo abaixo do menu (a busca) */
    linhaCelular?: React.ReactNode;
    /** Botão sol/lua — fica no menu, não flutuando sobre a loja */
    botaoTema?: React.ReactNode;
}) {
    const irPara = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return (
        <nav className="sticky top-0 z-30 bg-white/95 dark:bg-[#0e0e0e]/95 backdrop-blur border-b border-gray-200 dark:border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl overflow-hidden bg-[var(--brand)]/10 flex items-center justify-center shrink-0">
                        {props.logoUrl
                            ? <img src={props.logoUrl} alt={props.nomeLoja} className="w-full h-full object-cover" />
                            : <span className="font-loja text-lg text-[var(--brand)]">{props.iniciais}</span>}
                    </span>
                    <span className="text-left min-w-0">
                        <span className="block font-loja uppercase text-base tracking-wide text-gray-900 dark:text-white truncate">{props.nomeLoja}</span>
                        <span className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-neutral-400">
                            <span className={`w-1.5 h-1.5 rounded-full ${props.aberto ? 'bg-green-500' : 'bg-red-500'}`} />
                            <span className={props.aberto ? 'text-green-600 dark:text-green-400 font-semibold' : 'text-red-500 font-semibold'}>
                                {props.aberto ? 'Aberto agora' : 'Fechado'}
                            </span>
                            {props.aberto && props.tempoMedio && <span className="hidden sm:inline">· {props.tempoMedio} min</span>}
                        </span>
                    </span>
                </button>

                <div className="hidden md:flex items-center gap-6 text-sm font-semibold text-gray-600 dark:text-neutral-300">
                    <button onClick={() => irPara('cardapio')} className="hover:text-[var(--brand)]">Cardápio</button>
                    <button onClick={props.onAbrirContato} className="hover:text-[var(--brand)]">Contato</button>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {props.botaoTema}
                    <button
                        onClick={props.onAbrirContato}
                        aria-label="Informações, horários e redes sociais"
                        className="md:hidden w-10 h-10 rounded-xl border border-gray-200 dark:border-white/15 text-gray-700 dark:text-white flex items-center justify-center"
                    >
                        <Clock className="w-4 h-4" />
                    </button>
                    {props.onAbrirComanda && (
                        <button
                            onClick={props.onAbrirComanda}
                            className="relative hidden md:inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-gray-200 dark:border-white/15 text-sm font-semibold text-gray-800 dark:text-white hover:border-[var(--brand)]"
                        >
                            <Receipt className="w-4 h-4" />
                            <span className="hidden sm:inline">Minha comanda</span>
                            {!!props.comandaPedidos && (
                                <span className="absolute -top-1.5 -right-1.5 bg-green-500 text-white text-[10px] w-5 h-5 rounded-full flex items-center justify-center font-bold">
                                    {props.comandaPedidos}
                                </span>
                            )}
                        </button>
                    )}
                    <button
                        onClick={props.onAbrirSacola}
                        className="relative hidden md:inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-xl bg-[var(--cor-botao)] text-white text-sm font-bold shadow-md hover:opacity-90"
                    >
                        <ShoppingBag className="w-4 h-4" />
                        <span className="hidden sm:inline">{props.itensSacola > 0 ? formatBRL(props.totalSacola) : 'Sacola'}</span>
                        <span key={props.itensSacola} className="bg-white text-[var(--cor-botao)] text-[11px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center font-extrabold animate-pop">
                            {props.itensSacola}
                        </span>
                    </button>
                </div>
            </div>
            {/* busca suspensa (celular): só aparece ao tocar em "Buscar" no menu inferior */}
            {props.linhaCelular && <div className="md:hidden px-4 h-14 flex items-center animate-fade-in">{props.linhaCelular}</div>}
        </nav>
    );
}

/* ─── Menu inferior (celular, estilo aplicativo) ──────────────────────── */

export function MenuInferior({ ativo, onInicio, onCardapio, onBuscar, onSacola, onComanda, itensSacola, pedidosComanda, temComanda }: {
    ativo: 'inicio' | 'cardapio' | 'buscar' | 'sacola' | 'comanda';
    onInicio: () => void;
    onCardapio: () => void;
    onBuscar: () => void;
    onSacola: () => void;
    onComanda: () => void;
    itensSacola: number;
    pedidosComanda: number;
    temComanda: boolean;
}) {
    const itens = [
        { id: 'inicio', rotulo: 'Início', Icone: Home, acao: onInicio, contador: 0, desabilitado: false },
        { id: 'cardapio', rotulo: 'Cardápio', Icone: BookOpen, acao: onCardapio, contador: 0, desabilitado: false },
        { id: 'buscar', rotulo: 'Buscar', Icone: Search, acao: onBuscar, contador: 0, desabilitado: false },
        { id: 'sacola', rotulo: 'Sacola', Icone: ShoppingBag, acao: onSacola, contador: itensSacola, desabilitado: false },
        { id: 'comanda', rotulo: 'Comanda', Icone: Receipt, acao: onComanda, contador: pedidosComanda, desabilitado: !temComanda },
    ] as const;
    return (
        <nav
            aria-label="Menu da loja"
            className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#121212]/95 backdrop-blur border-t border-gray-200 dark:border-white/10 pb-[env(safe-area-inset-bottom)]"
        >
            <div className="grid grid-cols-5">
                {itens.map(({ id, rotulo, Icone, acao, contador, desabilitado }) => {
                    const marcado = ativo === id;
                    return (
                        <button
                            key={id}
                            onClick={acao}
                            disabled={desabilitado}
                            aria-current={marcado ? 'page' : undefined}
                            title={desabilitado ? 'Abra uma comanda para ver seus pedidos' : undefined}
                            className={`relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-semibold transition-colors disabled:opacity-35 ${marcado ? 'text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]' : 'text-gray-500 dark:text-neutral-400'}`}
                        >
                            <span className="relative">
                                <Icone className="w-6 h-6" />
                                {contador > 0 && (
                                    <span key={contador} className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--cor-botao)] text-white text-[10px] font-bold flex items-center justify-center animate-pop">
                                        {contador}
                                    </span>
                                )}
                            </span>
                            {rotulo}
                        </button>
                    );
                })}
            </div>
        </nav>
    );
}

/* ─── Banner principal (hero) ─────────────────────────────────────────── */

export function HeroLoja(props: {
    /** 'texto' (título/apoio/mini cards) ou 'imagem' (banners) — Configurações da loja */
    modo: 'texto' | 'imagem';
    banners: BannerLoja[];
    ativo: number;
    onSelecionar: (i: number) => void;
    titulo: string;
    subtitulo: string;
    capaUrl: string;
    /** Enquadramento vertical da capa (0 = topo, 100 = base) */
    capaPosicaoY?: number;
    chamada: string;
    selos: React.ReactNode;
    /** Produtos em destaque no formato texto (até 2) */
    produtosDestaque: any[];
    /** Busca o produto pelo id (banner de imagem ligado a produto) */
    produtoPorId: (id: string) => any | undefined;
    onAbrirProduto: (produto: any) => void;
    onAdicionarProduto: (produto: any) => void;
}) {
    // Formato imagem só com banner cadastrado; sem banner, volta ao texto
    const modoImagem = props.modo === 'imagem' && props.banners.length > 0;
    const banner = modoImagem ? props.banners[props.ativo] : undefined;
    const palavras = (props.titulo || '').trim().split(/\s+/);
    const corte = palavras.length > 1 ? Math.ceil(palavras.length / 2) : palavras.length;

    if (modoImagem && banner) {
        const produtoId = banner.linkUrl?.startsWith('produto:') ? banner.linkUrl.slice('produto:'.length) : undefined;
        const produto = produtoId ? props.produtoPorId(produtoId) : undefined;
        return (
            <section className="relative min-h-[56svh] lg:min-h-[72vh] flex items-end overflow-hidden bg-neutral-950 text-white">
                <img key={banner.imagemUrl} src={banner.imagemUrl} alt={produto?.nome || ''} className="absolute inset-0 w-full h-full object-cover animate-fade-in" />
                {/* arte limpa; só um leve escurecido embaixo para o botão e os pontos */}
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pb-8 sm:pb-12 flex items-end justify-between gap-4">
                    {produto ? (
                        <button
                            onClick={() => props.onAbrirProduto(produto)}
                            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--cor-botao)] text-white font-bold shadow-lg shadow-black/40 hover:opacity-90 active:scale-95 transition"
                        >
                            Pedir {produto.nome} <ArrowRight className="w-4 h-4" />
                        </button>
                    ) : <span />}
                    {props.banners.length > 1 && (
                        <div className="flex items-center gap-1.5">
                            {props.banners.map((b, i) => (
                                <button
                                    key={b.id}
                                    onClick={() => props.onSelecionar(i)}
                                    aria-label={`Ir para banner ${i + 1}`}
                                    className={`h-1.5 rounded-full transition-all ${i === props.ativo ? 'w-8 bg-[var(--cor-botao)]' : 'w-2.5 bg-white/50'}`}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </section>
        );
    }

    // Formato texto: fundo = foto de capa (ou cor da marca)
    return (
        <section className="relative min-h-[68svh] lg:min-h-[78vh] flex items-end overflow-hidden bg-neutral-950 text-white">
            <div
                className="absolute inset-0"
                style={{ background: `radial-gradient(120% 90% at 80% 10%, color-mix(in srgb, var(--brand-2, var(--brand)) 55%, transparent) 0%, transparent 60%), linear-gradient(160deg, #1d1410 0%, #0b0b0b 70%)` }}
            />
            {props.capaUrl && (
                <img
                    src={props.capaUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover animate-fade-in"
                    style={{ objectPosition: `50% ${props.capaPosicaoY ?? 50}%` }}
                />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />

            <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pb-10 sm:pb-16 pt-24 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
                <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.25em] text-[var(--destaque-escuro)] mb-3">{props.chamada}</p>
                    <h1 className="font-loja uppercase leading-[0.92] text-5xl sm:text-6xl lg:text-8xl max-w-4xl break-words">
                        {palavras.slice(0, corte).join(' ')}
                        {corte < palavras.length && <><br /><span className="text-[var(--titulo-hero)]">{palavras.slice(corte).join(' ')}</span></>}
                    </h1>
                    <p className="mt-4 text-sm sm:text-base text-white/80 max-w-xl">{props.subtitulo}</p>
                    {/* sem botão "Ver cardápio": o cardápio vem logo abaixo */}
                    {props.selos && <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-white/80">{props.selos}</div>}
                </div>

                {props.produtosDestaque.length > 0 && (
                    <div className="flex gap-3 shrink-0">
                        {props.produtosDestaque.map((p: any) => (
                            <button
                                key={p.id}
                                onClick={() => props.onAbrirProduto(p)}
                                className="group w-36 sm:w-44 text-left rounded-2xl overflow-hidden bg-white/10 backdrop-blur-md border border-white/15 hover:border-white/40 transition"
                            >
                                <div className="relative h-24 sm:h-28 bg-neutral-800 overflow-hidden">
                                    {p.imagemUrl
                                        ? <img src={p.imagemUrl} alt={p.nome} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                        : <div className="w-full h-full flex items-center justify-center"><UtensilsCrossed className="w-7 h-7 text-white/25" /></div>}
                                </div>
                                <div className="p-3">
                                    <p className="font-loja uppercase text-base leading-tight line-clamp-2">{p.nome}</p>
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                        <span className="text-sm font-extrabold">{formatBRL(Number(p.precoPromocional || p.preco))}</span>
                                        <span
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`Adicionar ${p.nome}`}
                                            onClick={(e) => { e.stopPropagation(); props.onAdicionarProduto(p); }}
                                            className="w-8 h-8 rounded-full bg-[var(--cor-botao)] flex items-center justify-center"
                                        >
                                            <Plus className="w-4 h-4" />
                                        </span>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/** Selos de confiança — cada um só aparece se houver dado real. */
/** Selo de nota — só com 5+ avaliações (status e tempo ficam no menu fixo). */
export function SeloNota({ avaliacao }: { avaliacao: { media: number; total: number } | null }) {
    if (!avaliacao) return null;
    return (
        <span className="inline-flex items-center gap-1.5">
            <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
            <strong className="text-white">{avaliacao.media.toFixed(1).replace('.', ',')}</strong>
            <span>({avaliacao.total} avaliações)</span>
        </span>
    );
}

/* ─── Título de seção ─────────────────────────────────────────────────── */

export function TituloSecao({ sobretitulo, titulo, lateral }: { sobretitulo: string; titulo: string; lateral?: React.ReactNode }) {
    return (
        <div className="flex items-end justify-between gap-4 mb-5">
            <div>
                {/* cor secundária só como acento (traço); texto na principal, por contraste */}
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]">
                    <span className="inline-block w-6 h-1 rounded-full bg-[var(--brand-2,var(--brand))]" />
                    {sobretitulo}
                </p>
                <h2 className="font-loja uppercase text-3xl sm:text-4xl lg:text-5xl leading-none text-gray-900 dark:text-white mt-2.5">{titulo}</h2>
            </div>
            {lateral}
        </div>
    );
}

/* ─── Card de produto ─────────────────────────────────────────────────── */

export function CardProduto({ produto, etiqueta, categoriaNome, quantidade, acabouDeAdicionar, onAbrir, onAdicionar, className = '' }: {
    produto: any;
    etiqueta?: string;
    categoriaNome?: string;
    quantidade: number;
    /** Marca de tempo da última adição deste produto (dispara a animação) */
    acabouDeAdicionar?: number;
    onAbrir: () => void;
    onAdicionar: () => void;
    className?: string;
}) {
    const temVideo = !!resolverVideo(produto.videoUrl);
    const preco = Number(produto.precoPromocional || produto.preco);
    const rotulo = etiqueta || (produto.precoPromocional ? 'Promoção' : produto.destaque ? 'Destaque' : undefined);
    // "+" vira ✓ por um instante depois de adicionar
    const [confirmou, setConfirmou] = useState(false);
    useEffect(() => {
        if (!acabouDeAdicionar) return;
        setConfirmou(true);
        const t = setTimeout(() => setConfirmou(false), 900);
        return () => clearTimeout(t);
    }, [acabouDeAdicionar]);
    return (
        // Card = a foto inteira; nome, preço e botão flutuam sobre um degradê escuro
        <article
            onClick={onAbrir}
            className={`group relative aspect-[9/16] min-[400px]:aspect-[2/3] sm:aspect-[3/4] rounded-2xl overflow-hidden bg-neutral-900 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer ${className}`}
        >
            {produto.imagemUrl ? (
                <img
                    src={produto.imagemUrl}
                    alt={produto.nome}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
            ) : (
                <div className="absolute inset-0 flex items-start justify-center pt-[22%]" style={{ background: 'radial-gradient(90% 70% at 50% 20%, color-mix(in srgb, var(--brand) 35%, #1a1a1a) 0%, #111 75%)' }}>
                    <UtensilsCrossed className="w-12 h-12 text-white/25" />
                </div>
            )}
            {/* degradê só na parte de baixo: a foto aparece inteira em cima */}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent from-0% via-30% to-55%" />

            <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                    {rotulo && (
                        <span className="bg-[var(--cor-etiqueta)] text-white text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md shadow">{rotulo}</span>
                    )}
                    {temVideo && (
                        <span className="bg-black/60 text-white text-[10px] font-semibold px-2 py-1 rounded-md flex items-center gap-1 backdrop-blur-sm">
                            <PlayCircle className="w-3.5 h-3.5" /> Vídeo
                        </span>
                    )}
                </div>
                {quantidade > 0 && (
                    <span key={quantidade} className="bg-white text-gray-900 text-[11px] font-bold min-w-6 h-6 px-1 rounded-full flex items-center justify-center shadow animate-pop">{quantidade}</span>
                )}
            </div>

            <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 text-white">
                {categoriaNome && <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">{categoriaNome}</p>}
                <h3 className="font-loja uppercase text-base sm:text-xl leading-tight mt-0.5 line-clamp-2 drop-shadow">{produto.nome}</h3>
                {/* descrição: sempre de 1 a 2 linhas (espaço de 1 linha mesmo sem texto) */}
                <p className="text-white/75 text-xs mt-1 line-clamp-2 min-h-[1rem] leading-4">{produto.descricao || ' '}</p>
                <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="leading-tight">
                        <p className="font-extrabold text-base sm:text-lg">{formatBRL(preco)}</p>
                        {produto.precoPromocional && <p className="text-white/60 text-[11px] line-through">{formatBRL(Number(produto.preco))}</p>}
                    </div>
                    <button
                        onClick={(e) => { e.stopPropagation(); onAdicionar(); }}
                        aria-label={`Adicionar ${produto.nome}`}
                        className={`shrink-0 w-10 h-10 rounded-full text-white flex items-center justify-center shadow-lg ring-2 ring-white/20 hover:opacity-90 active:scale-90 transition ${confirmou ? 'bg-green-600 animate-pop' : 'bg-[var(--cor-botao)]'}`}
                    >
                        {confirmou ? <Check className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                    </button>
                </div>
            </div>
        </article>
    );
}

/* ─── Carrossel horizontal ("Mais Pedidos") ───────────────────────────── */

export function Carrossel({ children }: { children: React.ReactNode }) {
    const trilho = useRef<HTMLDivElement | null>(null);
    const rolar = (dir: number) => trilho.current?.scrollBy({ left: dir * (trilho.current.clientWidth * 0.8), behavior: 'smooth' });
    return (
        <div className="relative">
            <div ref={trilho} className="flex gap-3 sm:gap-5 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-2">
                {children}
            </div>
            <button onClick={() => rolar(-1)} aria-label="Anterior" className="hidden md:flex absolute -left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white dark:bg-neutral-900 border border-gray-200 dark:border-white/15 shadow-lg items-center justify-center text-gray-700 dark:text-white">
                <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={() => rolar(1)} aria-label="Próximo" className="hidden md:flex absolute -right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white dark:bg-neutral-900 border border-gray-200 dark:border-white/15 shadow-lg items-center justify-center text-gray-700 dark:text-white">
                <ChevronRight className="w-5 h-5" />
            </button>
        </div>
    );
}

/* ─── Ícone por categoria (atalhos do celular) ────────────────────────── */

const ICONES_CATEGORIA: Array<[RegExp, typeof UtensilsCrossed]> = [
    [/drink|coquetel|caipi|gin|whisk|vinho|dose/, Martini],
    [/chope|cerveja|beer|choop/, Beer],
    [/bebida|refri|suco|agua|água/, CupSoda],
    [/cafe|café|cafeteria/, Coffee],
    [/sobremesa|doce|torta|bolo/, IceCream],
    [/pizza/, Pizza],
    [/burger|hamb|lanche|sanduic/, Sandwich],
    [/salada|vegano|vegetar/, Salad],
    [/sopa|caldo/, Soup],
    [/carne|churras|grelhad|prato/, Beef],
    [/peixe|frutos do mar|sushi|japon/, Fish],
    [/frango|asa|coxinha/, Drumstick],
    [/petisco|porç|porc|entrada|aperitivo|tira-gosto/, Popcorn],
    [/combo|kit|promo/, Sparkles],
];

export function iconeCategoria(nome: string) {
    const n = nome.toLowerCase();
    return ICONES_CATEGORIA.find(([re]) => re.test(n))?.[1] ?? UtensilsCrossed;
}

/* ─── Redes sociais ───────────────────────────────────────────────────── */

const ICONE_REDE: Record<LinkRede['rede'], typeof Globe> = { instagram: Instagram, facebook: Facebook, tiktok: Music2, site: Globe };

function RedesSociais({ redes, escuro }: { redes: LinkRede[]; escuro?: boolean }) {
    if (!redes.length) return null;
    return (
        <div className="flex flex-wrap gap-2">
            {redes.map(r => {
                const Icone = ICONE_REDE[r.rede];
                return (
                    <a
                        key={r.rede}
                        href={r.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={r.rotulo}
                        className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${escuro
                            ? 'border-white/15 text-white/85 hover:bg-white/10'
                            : 'border-gray-200 dark:border-white/15 text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-white/10'}`}
                    >
                        <Icone className="w-4 h-4" /> {r.rotulo}
                    </a>
                );
            })}
        </div>
    );
}

/* ─── Contato (conteúdo compartilhado: painel lateral e rodapé) ───────── */

function linkWhatsapp(telefone?: string | null) {
    const digitos = (telefone || '').replace(/\D/g, '');
    return digitos ? `https://wa.me/${digitos.length <= 11 ? `55${digitos}` : digitos}` : '';
}

function ListaHorarios({ horarios, claro }: { horarios: HorariosSemana; claro?: boolean }) {
    const dias = [1, 2, 3, 4, 5, 6, 0].map(d => ({ dia: DIAS_SEMANA_LABEL[d], h: horarios[String(d)] }));
    return (
        <ul className="space-y-1.5 text-sm">
            {dias.map(({ dia, h }) => (
                <li key={dia} className={`flex justify-between pb-1.5 border-b ${claro ? 'border-gray-100 dark:border-white/10' : 'border-white/5'}`}>
                    <span>{dia}</span>
                    <span className={h?.ativo ? (claro ? 'text-gray-900 dark:text-white font-medium' : 'text-white') : 'opacity-50'}>
                        {h?.ativo ? `${h.abre} – ${h.fecha}` : 'Fechado'}
                    </span>
                </li>
            ))}
        </ul>
    );
}

/** Painel lateral (sheet) de contato — mesmo padrão da sacola. */
export function PainelContato({ aberto, onFechar, nomeLoja, endereco, telefone, horarios, textoStatus, statusAberto, redes = [] }: {
    redes?: LinkRede[];
    aberto: boolean;
    onFechar: () => void;
    nomeLoja: string;
    endereco: string;
    telefone?: string | null;
    horarios: HorariosSemana;
    textoStatus: string;
    statusAberto: boolean;
}) {
    if (!aberto) return null;
    const whatsapp = linkWhatsapp(telefone);
    return (
        <div className="fixed inset-0 z-40 bg-gray-900/60 flex flex-col justify-end lg:flex-row lg:justify-end" onClick={onFechar}>
            <div
                className="bg-white dark:bg-neutral-900 rounded-t-2xl lg:rounded-none max-h-[90vh] lg:max-h-none lg:h-full lg:w-[420px] flex flex-col shadow-xl animate-slide-up lg:animate-slide-in-right"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-4 border-b border-gray-100 dark:border-neutral-800 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Informações</h2>
                    <button onClick={onFechar} aria-label="Fechar" className="bg-gray-100 dark:bg-neutral-800 p-2 rounded-full">
                        <X className="w-5 h-5 text-gray-500 dark:text-neutral-400" />
                    </button>
                </div>
                <div className="overflow-y-auto p-5 space-y-6 text-gray-600 dark:text-neutral-300">
                    <div>
                        <p className="font-loja uppercase text-2xl text-gray-900 dark:text-white">{nomeLoja}</p>
                        <p className={`mt-1 text-sm font-semibold flex items-center gap-1.5 ${statusAberto ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
                            <span className={`w-2 h-2 rounded-full ${statusAberto ? 'bg-green-500' : 'bg-red-500'}`} />
                            {textoStatus}
                        </p>
                    </div>
                    {(endereco || telefone) && (
                        <div className="space-y-2 text-sm">
                            {endereco && <p className="flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]" />{endereco}</p>}
                            {telefone && <p className="flex items-center gap-2"><Phone className="w-4 h-4 shrink-0 text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]" />{telefone}</p>}
                        </div>
                    )}
                    {whatsapp && (
                        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700">
                            <MessageCircle className="w-4 h-4" /> Falar no WhatsApp
                        </a>
                    )}
                    {redes.length > 0 && (
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)] mb-3">Redes sociais</p>
                            <RedesSociais redes={redes} />
                        </div>
                    )}
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)] mb-3">Horário de funcionamento</p>
                        <ListaHorarios horarios={horarios} claro />
                    </div>
                </div>
            </div>
        </div>
    );
}

/* ─── Minha comanda (tudo o que foi pedido na visita) ─────────────────── */

const STATUS_PEDIDO: Record<string, { rotulo: string; classe: string }> = {
    recebido: { rotulo: 'Recebido', classe: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
    aguardando_pagamento: { rotulo: 'Aguardando', classe: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
    pago: { rotulo: 'Recebido', classe: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
    confirmado: { rotulo: 'Confirmado', classe: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300' },
    em_preparo: { rotulo: 'Em preparo', classe: 'bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300' },
    pronto: { rotulo: 'Pronto', classe: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300' },
    saiu_para_entrega: { rotulo: 'A caminho', classe: 'bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300' },
    entregue: { rotulo: 'Entregue', classe: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-neutral-300' },
    cancelado: { rotulo: 'Cancelado', classe: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300' },
    recusado: { rotulo: 'Recusado', classe: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300' },
};
const DESTINO_PEDIDO: Record<string, string> = { BAR: 'Bar', COZINHA: 'Cozinha', SOBREMESAS: 'Sobremesas' };

/**
 * Painel "Minha comanda": todos os pedidos da visita (status, itens, valores)
 * e o total consumido. A sacola (o que ainda vai ser enviado) é outro painel.
 */
export function PainelComanda({ aberto, onFechar, comanda, carregando, onDividirConta, onPedirConta }: {
    aberto: boolean;
    onFechar: () => void;
    comanda: any;
    carregando: boolean;
    onDividirConta?: () => void;
    onPedirConta?: (formaPagamento: string) => Promise<void>;
}) {
    if (!aberto || !comanda) return null;
    const pedidos = [...(comanda.pedidos ?? [])].sort((a: any, b: any) => b.numeroPedido - a.numeroPedido);
    const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return (
        <div className="fixed inset-0 z-40 bg-gray-900/60 flex flex-col justify-end lg:flex-row lg:justify-end" onClick={onFechar}>
            <div
                className="bg-white dark:bg-neutral-900 rounded-t-2xl lg:rounded-none max-h-[90vh] lg:max-h-none lg:h-full lg:w-[420px] flex flex-col shadow-xl animate-slide-up lg:animate-slide-in-right"
                onClick={e => e.stopPropagation()}
            >
                <div className="p-4 border-b border-gray-100 dark:border-neutral-800 flex justify-between items-center">
                    <div>
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <Receipt className="w-5 h-5 text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]" /> Minha comanda
                        </h2>
                        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-0.5">
                            {comanda.mesaRelacao?.numero ? `${nomeMesa(comanda.mesaRelacao.numero)} · ` : ''}Comanda {comanda.codigo}
                        </p>
                    </div>
                    <button onClick={onFechar} aria-label="Fechar" className="bg-gray-100 dark:bg-neutral-800 p-2 rounded-full">
                        <X className="w-5 h-5 text-gray-500 dark:text-neutral-400" />
                    </button>
                </div>

                <div className="overflow-y-auto p-4 flex-1 space-y-3">
                    {carregando && pedidos.length === 0 && <p className="text-center py-10 text-sm text-gray-400">Carregando…</p>}
                    {!carregando && pedidos.length === 0 && (
                        <p className="text-center py-10 text-sm text-gray-400 dark:text-neutral-500">Você ainda não fez nenhum pedido.</p>
                    )}
                    {pedidos.map((p: any) => {
                        const st = STATUS_PEDIDO[p.status] ?? { rotulo: p.status, classe: 'bg-gray-100 text-gray-700' };
                        const cancelado = p.status === 'cancelado' || p.status === 'recusado';
                        return (
                            <div key={p.id} className={`rounded-xl border border-gray-100 dark:border-neutral-800 p-3 ${cancelado ? 'opacity-60' : ''}`}>
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                                        Pedido #{p.numeroPedido}
                                        <span className="font-normal text-gray-500 dark:text-neutral-400"> · {DESTINO_PEDIDO[p.destino] ?? ''} · {hora(p.createdAt)}</span>
                                    </p>
                                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${st.classe}`}>{st.rotulo}</span>
                                </div>
                                <ul className="mt-2 space-y-1">
                                    {(p.itens ?? []).map((i: any) => (
                                        <li key={i.id} className="flex justify-between gap-3 text-sm text-gray-700 dark:text-neutral-300">
                                            <span className="min-w-0">
                                                {i.quantidade}x {i.produto?.nome ?? 'Item'}
                                                {i.observacoes && <span className="block text-xs italic text-gray-400">&quot;{i.observacoes}&quot;</span>}
                                            </span>
                                            <span className="shrink-0">{formatBRL(Number(i.subtotal))}</span>
                                        </li>
                                    ))}
                                </ul>
                                <p className={`mt-2 pt-2 border-t border-gray-100 dark:border-neutral-800 text-right text-sm font-semibold text-gray-900 dark:text-white ${cancelado ? 'line-through' : ''}`}>
                                    {formatBRL(Number(p.total))}
                                </p>
                            </div>
                        );
                    })}
                </div>

                <div className="p-4 border-t border-gray-100 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900">
                    <div className="flex justify-between items-center">
                        <span className="font-medium text-gray-700 dark:text-neutral-300">Total consumido</span>
                        <span className="font-extrabold text-xl text-gray-900 dark:text-white">{formatBRL(Number(comanda.totalAcumulado ?? comanda.totalEstimado ?? 0))}</span>
                    </div>
                    {onDividirConta ? (
                        <button onClick={onDividirConta} className="mt-3 w-full bg-[var(--cor-botao)] text-white py-3 rounded-xl font-bold hover:opacity-90">
                            Dividir e pagar conta
                        </button>
                    ) : onPedirConta && pedidos.some((p: any) => p.status !== 'cancelado' && p.status !== 'recusado') ? (
                        <PedirConta pedida={comanda.contaPedida === true} onPedir={onPedirConta} />
                    ) : (
                        <p className="mt-2 text-xs text-gray-500 dark:text-neutral-400">O pagamento é feito no estabelecimento.</p>
                    )}
                </div>
            </div>
        </div>
    );
}

const FORMAS_PAGAMENTO = [['pix', 'Pix'], ['credito', 'Crédito'], ['debito', 'Débito'], ['dinheiro', 'Dinheiro']] as const;

/** Pede a conta já dizendo como vai pagar, para o garçom ir com a maquininha ou o troco */
function PedirConta({ pedida, onPedir }: { pedida: boolean; onPedir: (formaPagamento: string) => Promise<void> }) {
    const [escolhendo, setEscolhendo] = useState(false);
    const [enviando, setEnviando] = useState(false);

    const pedir = async (forma: string) => {
        setEnviando(true);
        try {
            await onPedir(forma);
            setEscolhendo(false);
        } finally {
            setEnviando(false);
        }
    };

    if (pedida) {
        return <p role="status" className="mt-3 text-center py-3 rounded-xl bg-green-50 dark:bg-green-500/10 text-sm font-bold text-green-700 dark:text-green-400">Conta pedida. O garçom vai até você.</p>;
    }

    return escolhendo ? (
        <div className="mt-3">
            <p className="text-xs font-semibold text-gray-600 dark:text-neutral-300 mb-2">Como você vai pagar?</p>
            <div className="grid grid-cols-2 gap-2">
                {FORMAS_PAGAMENTO.map(([id, rotulo]) => (
                    <button key={id} onClick={() => pedir(id)} disabled={enviando} className="py-3 rounded-xl border border-gray-200 dark:border-white/10 text-sm font-bold text-gray-900 dark:text-white disabled:opacity-60">
                        {rotulo}
                    </button>
                ))}
            </div>
        </div>
    ) : (
        <>
            <button onClick={() => setEscolhendo(true)} className="mt-3 w-full bg-[var(--cor-botao)] text-white py-3 rounded-xl font-bold hover:opacity-90">
                Pedir a conta
            </button>
            <p className="mt-2 text-xs text-gray-500 dark:text-neutral-400 text-center">O pagamento é feito no estabelecimento.</p>
        </>
    );
}

/* ─── Rodapé ──────────────────────────────────────────────────────────── */

export function RodapeLoja({ nomeLoja, endereco, telefone, horarios, redes = [] }: {
    redes?: LinkRede[];
    nomeLoja: string;
    endereco: string;
    telefone?: string | null;
    horarios: HorariosSemana;
}) {
    const whatsapp = linkWhatsapp(telefone);
    return (
        <footer id="contato" className="mt-16 bg-neutral-950 text-white/80 scroll-mt-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-3">
                <div>
                    <p className="font-loja uppercase text-2xl text-white">{nomeLoja}</p>
                    {endereco && (
                        <p className="mt-3 text-sm flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[var(--destaque-escuro)]" />{endereco}</p>
                    )}
                    {telefone && (
                        <p className="mt-2 text-sm flex items-center gap-2"><Phone className="w-4 h-4 shrink-0 text-[var(--destaque-escuro)]" />{telefone}</p>
                    )}
                    {whatsapp && (
                        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700">
                            <MessageCircle className="w-4 h-4" /> Falar no WhatsApp
                        </a>
                    )}
                    {redes.length > 0 && <div className="mt-4"><RedesSociais redes={redes} escuro /></div>}
                </div>
                <div className="md:col-span-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--destaque-escuro)] mb-3">Horário de funcionamento</p>
                    <div className="max-w-md"><ListaHorarios horarios={horarios} /></div>
                </div>
            </div>
            <div className="border-t border-white/10 py-4 text-center text-[11px] text-white/40">
                Cardápio digital por Dine
            </div>
        </footer>
    );
}
