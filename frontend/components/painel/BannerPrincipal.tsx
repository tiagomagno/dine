'use client';

import { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, Type, Plus, X, UtensilsCrossed } from 'lucide-react';
import { FONTES_TITULO, type FonteTitulo } from '@/lib/fontesLoja';

export type ModoBanner = 'texto' | 'imagem';

interface ProdutoResumo { id: string; nome: string; preco: number; precoPromocional?: number | null; imagemUrl?: string | null }

const MAX_PRODUTOS = 2;
const CAMPO = 'w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none';
const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

/**
 * Topo da loja (banner principal) em um de dois formatos:
 * - Texto: título, texto de apoio, fonte e até 2 produtos em mini cards;
 * - Imagem: os banners cadastrados (`gerenciadorImagens`), cada um podendo
 *   levar a um produto.
 */
export function BannerPrincipal(props: {
    modo: ModoBanner;
    onModo: (m: ModoBanner) => void;
    titulo: string;
    onTitulo: (v: string) => void;
    texto: string;
    onTexto: (v: string) => void;
    fonte: FonteTitulo;
    onFonte: (f: FonteTitulo) => void;
    produtosIds: string[];
    onProdutosIds: (ids: string[]) => void;
    nomeLoja: string;
    corPrincipal: string;
    corTitulo: string;
    capaUrl: string;
    capaPosicaoY: number;
    /** Gerenciador de banners de imagem (renderizado no formato Imagem) */
    gerenciadorImagens: React.ReactNode;
}) {
    const [produtos, setProdutos] = useState<ProdutoResumo[]>([]);
    const [escolhendo, setEscolhendo] = useState(false);

    useEffect(() => {
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
        fetch(`${apiUrl}/api/produtos`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
            .then(r => (r.ok ? r.json() : []))
            .then(d => setProdutos((Array.isArray(d) ? d : d.produtos || []).map((p: any) => ({
                id: p.id, nome: p.nome, preco: Number(p.preco), precoPromocional: p.precoPromocional ? Number(p.precoPromocional) : null, imagemUrl: p.imagemUrl,
            }))))
            .catch(() => setProdutos([]));
    }, []);

    const fonteAtual = FONTES_TITULO.find(f => f.id === props.fonte) ?? FONTES_TITULO[0];
    const titulo = (props.titulo || props.nomeLoja || 'Sua loja').trim();
    const palavras = titulo.split(/\s+/);
    const corte = palavras.length > 1 ? Math.ceil(palavras.length / 2) : palavras.length;
    const selecionados = props.produtosIds.map(id => produtos.find(p => p.id === id)).filter(Boolean) as ProdutoResumo[];

    const alternarProduto = (id: string) => {
        if (props.produtosIds.includes(id)) props.onProdutosIds(props.produtosIds.filter(x => x !== id));
        else if (props.produtosIds.length < MAX_PRODUTOS) props.onProdutosIds([...props.produtosIds, id]);
    };

    return (
        <div>
            <h3 className="text-lg font-bold text-gray-900">Banner principal</h3>
            <p className="text-sm text-gray-500 mt-0.5">O topo da loja, a primeira coisa que o cliente vê. Escolha o formato.</p>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
                {([
                    { id: 'texto', nome: 'Texto', Icone: Type, desc: 'Título e texto seus, com a fonte escolhida e até 2 produtos em destaque.' },
                    { id: 'imagem', nome: 'Imagem', Icone: ImageIcon, desc: 'Arte pronta. Cada banner pode levar direto a um produto.' },
                ] as const).map(({ id, nome, Icone, desc }) => {
                    const ativo = props.modo === id;
                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => props.onModo(id)}
                            aria-pressed={ativo}
                            className={`relative text-left rounded-xl border-2 p-4 transition-colors ${ativo ? 'border-[#e9463c] bg-[#e9463c]/5' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                        >
                            <span className="flex items-center gap-2 font-bold text-gray-900"><Icone className="w-4 h-4 text-[#e9463c]" /> {nome}</span>
                            <span className="block text-sm text-gray-500 mt-1">{desc}</span>
                            {ativo && <Check className="absolute top-3 right-3 w-4 h-4 text-[#e9463c]" />}
                        </button>
                    );
                })}
            </div>

            {props.modo === 'imagem' ? (
                <div className="mt-6">{props.gerenciadorImagens}</div>
            ) : (
                <div className="mt-6 space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-w-3xl">
                        <label className="block">
                            <span className="block text-sm font-semibold text-gray-800 mb-1.5">Título</span>
                            <input value={props.titulo} onChange={e => props.onTitulo(e.target.value)} maxLength={80} placeholder={props.nomeLoja || 'Nome da loja'} className={CAMPO} />
                            <span className="block text-xs text-gray-500 mt-1">Vazio = nome da loja.</span>
                        </label>
                        <label className="block">
                            <span className="block text-sm font-semibold text-gray-800 mb-1.5">Texto de apoio</span>
                            <input value={props.texto} onChange={e => props.onTexto(e.target.value)} maxLength={160} placeholder="Escolha, peça pelo celular e acompanhe tudo por aqui." className={CAMPO} />
                        </label>
                    </div>

                    <div>
                        <span className="block text-sm font-semibold text-gray-800 mb-2">Fonte do título</span>
                        <div className="flex flex-wrap gap-2">
                            {FONTES_TITULO.map((f) => {
                                const ativo = props.fonte === f.id;
                                return (
                                    <button
                                        key={f.id}
                                        type="button"
                                        onClick={() => props.onFonte(f.id)}
                                        aria-pressed={ativo}
                                        className={`px-4 py-2 rounded-full border text-sm font-semibold transition-colors ${ativo ? 'border-[#e9463c] bg-[#e9463c] text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'}`}
                                    >
                                        {f.nome}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <span className="block text-sm font-semibold text-gray-800">Produtos em destaque <span className="font-normal text-gray-500">(até {MAX_PRODUTOS}, opcional)</span></span>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            {selecionados.map(p => (
                                <span key={p.id} className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-gray-100 text-sm font-medium text-gray-800">
                                    {p.nome}
                                    <button type="button" onClick={() => alternarProduto(p.id)} aria-label={`Tirar ${p.nome}`} className="w-5 h-5 rounded-full hover:bg-gray-200 flex items-center justify-center">
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </span>
                            ))}
                            {props.produtosIds.length < MAX_PRODUTOS && (
                                <button type="button" onClick={() => setEscolhendo(v => !v)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-dashed border-gray-300 text-sm font-medium text-gray-600 hover:border-gray-500">
                                    <Plus className="w-4 h-4" /> Escolher produto
                                </button>
                            )}
                        </div>
                        {escolhendo && props.produtosIds.length < MAX_PRODUTOS && (
                            <div className="mt-2 max-w-xl max-h-56 overflow-y-auto rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
                                {produtos.filter(p => !props.produtosIds.includes(p.id)).map(p => (
                                    <button key={p.id} type="button" onClick={() => { alternarProduto(p.id); setEscolhendo(false); }} className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-gray-50">
                                        <span className="text-sm text-gray-800">{p.nome}</span>
                                        <span className="text-sm font-semibold text-gray-600">{brl(p.precoPromocional || p.preco)}</span>
                                    </button>
                                ))}
                                {produtos.length === 0 && <p className="px-4 py-3 text-sm text-gray-500">Cadastre produtos no Cardápio primeiro.</p>}
                            </div>
                        )}
                    </div>

                    {/* Simulação do topo em texto */}
                    <div className="max-w-3xl rounded-2xl overflow-hidden border border-gray-200">
                        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500">Simulação · {fonteAtual.nome}</div>
                        <div className="relative px-6 py-8 text-white overflow-hidden bg-neutral-950">
                            {props.capaUrl ? (
                                <img src={props.capaUrl} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: `50% ${props.capaPosicaoY}%` }} />
                            ) : (
                                <div className="absolute inset-0" style={{ background: `radial-gradient(120% 90% at 85% 0%, ${props.corPrincipal || '#F26B21'}55 0%, transparent 60%), #0b0b0b` }} />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/20" />
                            <div className="relative flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
                                <div className="min-w-0">
                                    <p className={`${fonteAtual.className} uppercase leading-[0.95] text-4xl sm:text-5xl break-words`}>
                                        {palavras.slice(0, corte).join(' ')}
                                        {corte < palavras.length && <><br /><span style={{ color: props.corTitulo }}>{palavras.slice(corte).join(' ')}</span></>}
                                    </p>
                                    <p className="mt-3 text-sm text-white/75">{props.texto || 'Escolha, peça pelo celular e acompanhe tudo por aqui.'}</p>
                                </div>
                                {selecionados.length > 0 && (
                                    <div className="flex gap-3 shrink-0">
                                        {selecionados.map(p => (
                                            <div key={p.id} className="w-32 rounded-xl overflow-hidden bg-white/10 backdrop-blur border border-white/15">
                                                <div className="h-16 bg-neutral-800 flex items-center justify-center">
                                                    {p.imagemUrl ? <img src={p.imagemUrl} alt="" className="w-full h-full object-cover" /> : <UtensilsCrossed className="w-5 h-5 text-white/30" />}
                                                </div>
                                                <p className={`${fonteAtual.className} uppercase px-2 pt-2 text-sm leading-tight line-clamp-2`}>{p.nome}</p>
                                                <p className="px-2 pb-2 text-xs font-bold">{brl(p.precoPromocional || p.preco)}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
