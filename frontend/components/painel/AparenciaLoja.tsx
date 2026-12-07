'use client';

import { Moon, Sun, Check } from 'lucide-react';

export type TemaLoja = 'escuro' | 'claro';

/** Tema padrão da loja pública (o cliente ainda pode trocar pelo sol/lua). */
export function AparenciaLoja({ tema, onTema, corPrincipal }: {
    tema: TemaLoja;
    onTema: (tema: TemaLoja) => void;
    corPrincipal: string;
}) {
    return (
        <div>
            <h3 className="text-lg font-bold text-gray-900">Tema da loja</h3>
            <p className="text-sm text-gray-500 mt-0.5">Como a loja abre para o cliente. Ele ainda pode alternar pelo botão sol/lua.</p>
            <div className="mt-3 grid grid-cols-2 gap-3 max-w-md">
                {([
                    { id: 'escuro', nome: 'Escuro', Icone: Moon, fundo: 'bg-neutral-950' },
                    { id: 'claro', nome: 'Claro', Icone: Sun, fundo: 'bg-gray-100' },
                ] as const).map(({ id, nome, Icone, fundo }) => {
                    const ativo = tema === id;
                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => onTema(id)}
                            aria-pressed={ativo}
                            className={`relative rounded-xl border-2 overflow-hidden text-left transition-colors ${ativo ? 'border-[#e9463c]' : 'border-gray-200 hover:border-gray-300'}`}
                        >
                            <div className={`h-16 ${fundo} flex items-center justify-center`}>
                                <span className="px-3 py-1 rounded-md text-[11px] font-bold text-white" style={{ background: corPrincipal || '#F26B21' }}>Botão</span>
                            </div>
                            <div className="px-3 py-2 bg-white flex items-center gap-2 text-sm font-semibold text-gray-800">
                                <Icone className="w-4 h-4" /> {nome}
                            </div>
                            {ativo && <Check className="absolute top-2 right-2 w-4 h-4 text-[#e9463c]" />}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
