'use client';

/**
 * Blocos visuais da vitrine da loja pública (spec .spec/features/loja-online).
 * Estrutura inspirada na referência estudada (barra de oferta, menu fixo,
 * banner principal, selos, "Mais Pedidos", cards com foto grande, rodapé),
 * mas 100% dirigida pelos dados do estabelecimento: cor via `--brand`,
 * textos/imagens dos banners e configurações — nenhum dado inventado.
 */

import { useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Copy, MapPin, MessageCircle, Phone, PlayCircle, Plus, Receipt, ShoppingBag, Star, X } from 'lucide-react';
import { ProdutoImagem, resolverVideo } from './ProdutoMidia';
import { DIAS_SEMANA_LABEL, type HorariosSemana } from '@/lib/horario';

export interface BannerLoja {
    id: string;
    imagemUrl: string;
    titulo?: string;
    subtitulo?: string;
    cupomCodigo?: string;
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
                    <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-[var(--brand)]">Início</button>
                    <button onClick={() => irPara('cardapio')} className="hover:text-[var(--brand)]">Cardápio</button>
                    <button onClick={() => irPara('contato')} className="hover:text-[var(--brand)]">Contato</button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {props.onAbrirComanda && (
                        <button
                            onClick={props.onAbrirComanda}
                            className="relative inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-gray-200 dark:border-white/15 text-sm font-semibold text-gray-800 dark:text-white hover:border-[var(--brand)]"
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
                        className="relative inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-xl bg-[var(--brand)] text-white text-sm font-bold shadow-md hover:opacity-90"
                    >
                        <ShoppingBag className="w-4 h-4" />
                        <span className="hidden sm:inline">{props.itensSacola > 0 ? formatBRL(props.totalSacola) : 'Sacola'}</span>
                        <span className="bg-white text-[var(--brand)] text-[11px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center font-extrabold">
                            {props.itensSacola}
                        </span>
                    </button>
                </div>
            </div>
        </nav>
    );
}

/* ─── Banner principal (hero) ─────────────────────────────────────────── */

export function HeroLoja(props: {
    banners: BannerLoja[];
    ativo: number;
    onSelecionar: (i: number) => void;
    nomeLoja: string;
    capaUrl: string;
    chamada: string;
    subtitulo: string;
    mostrarCupom: boolean;
    onCopiarCupom: (codigo: string) => void;
    selos: React.ReactNode;
}) {
    const banner = props.banners[props.ativo];
    const fundo = banner?.imagemUrl || props.capaUrl;
    const titulo = (banner?.titulo || props.nomeLoja).trim();
    // Última metade das palavras na cor da marca, como na referência
    const palavras = titulo.split(/\s+/);
    const corte = palavras.length > 1 ? Math.ceil(palavras.length / 2) : palavras.length;

    return (
        <section className="relative min-h-[68svh] lg:min-h-[78vh] flex items-end overflow-hidden bg-neutral-950 text-white">
            <div
                className="absolute inset-0"
                style={{ background: `radial-gradient(120% 90% at 80% 10%, color-mix(in srgb, var(--brand) 55%, transparent) 0%, transparent 60%), linear-gradient(160deg, #1d1410 0%, #0b0b0b 70%)` }}
            />
            {fundo && (
                <img key={fundo} src={fundo} alt="" className="absolute inset-0 w-full h-full object-cover animate-fade-in" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />

            <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pb-10 sm:pb-16 pt-24">
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.25em] text-[var(--brand)] mb-3">{props.chamada}</p>
                <h1 className="font-loja uppercase leading-[0.92] text-5xl sm:text-6xl lg:text-8xl max-w-4xl break-words">
                    {palavras.slice(0, corte).join(' ')}
                    {corte < palavras.length && <><br /><span className="text-[var(--brand)]">{palavras.slice(corte).join(' ')}</span></>}
                </h1>
                <p className="mt-4 text-sm sm:text-base text-white/80 max-w-xl">{banner?.subtitulo || props.subtitulo}</p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                        onClick={() => document.getElementById('cardapio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--brand)] text-white font-bold shadow-lg shadow-black/40 hover:opacity-90 active:scale-95 transition"
                    >
                        Ver cardápio <ArrowRight className="w-4 h-4" />
                    </button>
                    {props.mostrarCupom && banner?.cupomCodigo && (
                        <button
                            onClick={() => props.onCopiarCupom(banner.cupomCodigo!)}
                            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/20 bg-white/5 backdrop-blur text-sm"
                        >
                            <span className="text-[10px] uppercase tracking-wider text-white/60">Cupom</span>
                            <strong className="tracking-wider">{banner.cupomCodigo}</strong>
                            <Copy className="w-3.5 h-3.5 text-white/60" />
                        </button>
                    )}
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-white/80">{props.selos}</div>

                {props.banners.length > 1 && (
                    <div className="mt-8 flex items-center gap-1.5">
                        {props.banners.map((b, i) => (
                            <button
                                key={b.id}
                                onClick={() => props.onSelecionar(i)}
                                aria-label={`Ir para banner ${i + 1}`}
                                className={`h-1.5 rounded-full transition-all ${i === props.ativo ? 'w-8 bg-[var(--brand)]' : 'w-2.5 bg-white/40'}`}
                            />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/** Selos de confiança — cada um só aparece se houver dado real. */
export function SelosLoja({ avaliacao, aberto, textoStatus, tempoMedio }: {
    avaliacao: { media: number; total: number } | null;
    aberto: boolean;
    textoStatus: string;
    tempoMedio?: string;
}) {
    return (
        <>
            {avaliacao && (
                <span className="inline-flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <strong className="text-white">{avaliacao.media.toFixed(1).replace('.', ',')}</strong>
                    <span>({avaliacao.total} avaliações)</span>
                </span>
            )}
            <span className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${aberto ? 'bg-green-500' : 'bg-red-500'}`} />
                {textoStatus}
            </span>
            {aberto && tempoMedio && (
                <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" /> {tempoMedio} min em média
                </span>
            )}
        </>
    );
}

/* ─── Título de seção ─────────────────────────────────────────────────── */

export function TituloSecao({ sobretitulo, titulo, lateral }: { sobretitulo: string; titulo: string; lateral?: React.ReactNode }) {
    return (
        <div className="flex items-end justify-between gap-4 mb-5">
            <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--brand)]">{sobretitulo}</p>
                <h2 className="font-loja uppercase text-3xl sm:text-4xl lg:text-5xl leading-none text-gray-900 dark:text-white mt-1">{titulo}</h2>
            </div>
            {lateral}
        </div>
    );
}

/* ─── Card de produto ─────────────────────────────────────────────────── */

export function CardProduto({ produto, etiqueta, categoriaNome, quantidade, onAbrir, onAdicionar, className = '' }: {
    produto: any;
    etiqueta?: string;
    categoriaNome?: string;
    quantidade: number;
    onAbrir: () => void;
    onAdicionar: () => void;
    className?: string;
}) {
    const temVideo = !!resolverVideo(produto.videoUrl);
    const preco = Number(produto.precoPromocional || produto.preco);
    const rotulo = etiqueta || (produto.precoPromocional ? 'Promoção' : produto.destaque ? 'Destaque' : undefined);
    return (
        <article
            onClick={onAbrir}
            className={`group bg-white dark:bg-[#161412] rounded-2xl overflow-hidden border border-gray-100 dark:border-white/10 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col ${className}`}
        >
            <div className="relative aspect-[4/3] overflow-hidden bg-gray-100 dark:bg-neutral-900">
                <ProdutoImagem src={produto.imagemUrl} alt={produto.nome} className="group-hover:scale-105 transition-transform duration-500" />
                {rotulo && (
                    <span className="absolute top-3 left-3 bg-[var(--brand)] text-white text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md shadow">{rotulo}</span>
                )}
                {temVideo && (
                    <span className="absolute bottom-3 left-3 bg-black/60 text-white text-[10px] font-semibold px-2 py-1 rounded-full flex items-center gap-1 backdrop-blur-sm">
                        <PlayCircle className="w-3.5 h-3.5" /> Vídeo
                    </span>
                )}
                {quantidade > 0 && (
                    <span className="absolute top-3 right-3 bg-gray-900 text-white text-[11px] font-bold min-w-6 h-6 px-1 rounded-full flex items-center justify-center shadow">{quantidade}</span>
                )}
            </div>
            <div className="p-3 sm:p-4 flex-1 flex flex-col">
                {categoriaNome && <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--brand)]">{categoriaNome}</p>}
                <h3 className="font-loja uppercase text-lg sm:text-xl leading-tight text-gray-900 dark:text-white mt-0.5 line-clamp-2">{produto.nome}</h3>
                {produto.descricao && (
                    <p className="text-gray-500 dark:text-neutral-400 text-xs sm:text-sm mt-1 line-clamp-2">{produto.descricao}</p>
                )}
                <div className="mt-auto pt-3 mt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between gap-2">
                    <div className="leading-tight">
                        <p className="font-extrabold text-gray-900 dark:text-white">{formatBRL(preco)}</p>
                        {produto.precoPromocional && <p className="text-gray-400 text-[11px] line-through">{formatBRL(Number(produto.preco))}</p>}
                    </div>
                    <button
                        onClick={(e) => { e.stopPropagation(); onAdicionar(); }}
                        aria-label={`Adicionar ${produto.nome}`}
                        className="shrink-0 w-10 h-10 rounded-full bg-[var(--brand)] text-white flex items-center justify-center shadow-md hover:opacity-90 active:scale-90 transition"
                    >
                        <Plus className="w-5 h-5" />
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
            <div ref={trilho} className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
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

/* ─── Rodapé ──────────────────────────────────────────────────────────── */

export function RodapeLoja({ nomeLoja, endereco, telefone, horarios }: {
    nomeLoja: string;
    endereco: string;
    telefone?: string | null;
    horarios: HorariosSemana;
}) {
    const digitos = (telefone || '').replace(/\D/g, '');
    const whatsapp = digitos ? `https://wa.me/${digitos.length <= 11 ? `55${digitos}` : digitos}` : '';
    const dias = [1, 2, 3, 4, 5, 6, 0].map(d => ({ dia: DIAS_SEMANA_LABEL[d], h: horarios[String(d)] }));
    return (
        <footer id="contato" className="mt-16 bg-neutral-950 text-white/80 scroll-mt-24">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid gap-10 md:grid-cols-3">
                <div>
                    <p className="font-loja uppercase text-2xl text-white">{nomeLoja}</p>
                    {endereco && (
                        <p className="mt-3 text-sm flex items-start gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[var(--brand)]" />{endereco}</p>
                    )}
                    {telefone && (
                        <p className="mt-2 text-sm flex items-center gap-2"><Phone className="w-4 h-4 shrink-0 text-[var(--brand)]" />{telefone}</p>
                    )}
                    {whatsapp && (
                        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700">
                            <MessageCircle className="w-4 h-4" /> Falar no WhatsApp
                        </a>
                    )}
                </div>
                <div className="md:col-span-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--brand)] mb-3">Horário de funcionamento</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-sm">
                        {dias.map(({ dia, h }) => (
                            <li key={dia} className="flex justify-between border-b border-white/5 pb-1.5">
                                <span>{dia}</span>
                                <span className={h?.ativo ? 'text-white' : 'text-white/40'}>{h?.ativo ? `${h.abre} – ${h.fecha}` : 'Fechado'}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            <div className="border-t border-white/10 py-4 text-center text-[11px] text-white/40">
                Cardápio digital por Dine
            </div>
        </footer>
    );
}
