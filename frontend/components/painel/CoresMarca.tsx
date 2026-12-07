'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

type QualCor = 'principal' | 'secundaria';
export type ElementoCor = 'botoes' | 'etiquetas' | 'tituloBanner' | 'categoriaAtiva';
export type AplicacaoCores = Record<ElementoCor, QualCor>;

export const APLICACAO_PADRAO: AplicacaoCores = {
    botoes: 'principal', etiquetas: 'principal', tituloBanner: 'principal', categoriaAtiva: 'principal',
};

const ELEMENTOS: Array<{ id: ElementoCor; nome: string; onde: string }> = [
    { id: 'botoes', nome: 'Botões', onde: 'Ver cardápio, +, sacola e adicionar' },
    { id: 'etiquetas', nome: 'Etiquetas dos produtos', onde: 'Mais pedido, Promoção, Destaque' },
    { id: 'tituloBanner', nome: 'Destaque do título', onde: 'Segunda linha do título do banner' },
    { id: 'categoriaAtiva', nome: 'Categoria selecionada', onde: 'Categoria escolhida no cardápio' },
];

const HEX_VALIDO = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * Cores da marca (principal + secundária opcional) e em quais elementos da
 * loja cada uma aparece. Ao enviar a logo, as cores dela já entram nos
 * campos (ver ConfiguracoesEstabelecimento) — aqui o dono ajusta ou remove.
 */
export function CoresMarca({ principal, secundaria, onPrincipal, onSecundaria, aplicacao, onAplicacao }: {
    principal: string;
    secundaria: string;
    onPrincipal: (cor: string) => void;
    onSecundaria: (cor: string) => void;
    aplicacao: AplicacaoCores;
    onAplicacao: (aplicacao: AplicacaoCores) => void;
}) {
    const temSecundaria = HEX_VALIDO.test(secundaria);
    return (
        <div>
            <h3 className="text-lg font-bold text-gray-900">Cores da marca</h3>
            <p className="text-sm text-gray-500 mt-0.5">
                Ao enviar a logo, as cores dela já entram aqui — ajuste se quiser. Marca de uma cor só? Deixe a secundária vazia.
            </p>

            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
                <CampoCor titulo="Principal" valor={principal} onChange={onPrincipal} />
                <CampoCor titulo="Secundária" valor={secundaria} onChange={onSecundaria} removivel />
            </div>

            <div className="mt-6 max-w-2xl">
                <h4 className="text-sm font-semibold text-gray-800">Onde cada cor aparece na loja</h4>
                <div className="mt-2 divide-y divide-gray-100 rounded-xl border border-gray-200">
                    {ELEMENTOS.map((el) => (
                        <div key={el.id} className="flex items-center justify-between gap-4 px-4 py-3">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-gray-900">{el.nome}</p>
                                <p className="text-xs text-gray-500">{el.onde}</p>
                            </div>
                            <div className="inline-flex shrink-0 rounded-lg border border-gray-200 p-0.5 bg-gray-50">
                                {(['principal', 'secundaria'] as const).map((qual) => {
                                    const cor = qual === 'principal' ? principal : secundaria;
                                    const ativo = aplicacao[el.id] === qual;
                                    const desabilitado = qual === 'secundaria' && !temSecundaria;
                                    return (
                                        <button
                                            key={qual}
                                            type="button"
                                            disabled={desabilitado}
                                            onClick={() => onAplicacao({ ...aplicacao, [el.id]: qual })}
                                            title={desabilitado ? 'Defina a cor secundária primeiro' : undefined}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-40 ${ativo ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-800'}`}
                                        >
                                            <span className="w-3 h-3 rounded-full border border-black/10" style={{ background: HEX_VALIDO.test(cor) ? cor : 'transparent' }} />
                                            {qual === 'principal' ? 'Principal' : 'Secundária'}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function CampoCor({ titulo, valor, onChange, removivel }: {
    titulo: string;
    valor: string;
    onChange: (cor: string) => void;
    removivel?: boolean;
}) {
    const [texto, setTexto] = useState(valor);
    useEffect(() => setTexto(valor), [valor]);
    const corValida = HEX_VALIDO.test(valor);

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-3">
            <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-700">{titulo}</span>
                {removivel && valor && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); onChange(''); }} className="text-gray-400 hover:text-red-600" aria-label="Remover cor secundária" title="Remover">
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>
            <div className="flex items-center gap-2">
                <label className="relative w-11 h-11 rounded-lg border border-gray-200 overflow-hidden shrink-0 cursor-pointer" style={{ background: corValida ? valor : 'repeating-linear-gradient(45deg,#f3f4f6 0 6px,#fff 6px 12px)' }}>
                    <input
                        type="color"
                        value={corValida && valor.length === 7 ? valor : '#ffffff'}
                        onChange={(e) => onChange(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        aria-label={`Escolher cor ${titulo.toLowerCase()}`}
                    />
                </label>
                <input
                    type="text"
                    value={texto}
                    onChange={(e) => {
                        const v = e.target.value.trim();
                        setTexto(v);
                        if (v === '' && removivel) onChange('');
                        else if (HEX_VALIDO.test(v)) onChange(v.toLowerCase());
                    }}
                    placeholder={removivel ? 'Opcional' : '#F26B21'}
                    maxLength={7}
                    className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-lg font-mono text-sm font-semibold uppercase text-gray-900 placeholder:normal-case placeholder:font-sans placeholder:font-normal placeholder:text-gray-400 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none"
                />
            </div>
        </div>
    );
}
