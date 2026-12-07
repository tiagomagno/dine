'use client';

import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { ImagePlus, Loader2, Move, Trash2 } from 'lucide-react';

interface Props {
    rotulo: string;
    dica: string;
    valor: string;
    onChange: (url: string) => void;
    /** 'logo' = quadrado, imagem inteira; 'capa' = faixa larga, com enquadramento */
    formato: 'logo' | 'capa';
    /** Enquadramento vertical da capa (0 = topo, 100 = base) */
    posicaoY?: number;
    onPosicaoY?: (y: number) => void;
    /** Recebe o arquivo escolhido (ex.: extrair as cores da logo) */
    onArquivo?: (arquivo: File) => void;
}

const TAMANHO_MAX = 5 * 1024 * 1024; // mesmo limite do backend

/**
 * Envia uma imagem para /api/upload/image e devolve a URL pelo onChange.
 * Layout em linha: título/dica à esquerda, ação à direita, prévia abaixo
 * com a lixeira no canto. Na capa, arrastar a prévia ajusta o enquadramento.
 */
export function CampoImagemLoja({ rotulo, dica, valor, onChange, formato, posicaoY = 50, onPosicaoY, onArquivo }: Props) {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const arrasto = useRef<{ y: number; inicial: number; altura: number } | null>(null);
    const [enviando, setEnviando] = useState(false);
    const [arrastando, setArrastando] = useState(false);

    const enviar = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const arquivo = e.target.files?.[0];
        e.target.value = '';
        if (!arquivo) return;
        if (!arquivo.type.startsWith('image/')) {
            toast.error('Escolha um arquivo de imagem (JPG, PNG ou WebP).');
            return;
        }
        if (arquivo.size > TAMANHO_MAX) {
            toast.error('Imagem maior que 5 MB. Reduza o tamanho e tente de novo.');
            return;
        }

        setEnviando(true);
        try {
            const token = localStorage.getItem('token');
            const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
            const corpo = new FormData();
            corpo.append('file', arquivo);
            const res = await fetch(`${apiUrl}/api/upload/image`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: corpo,
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.url) throw new Error(json.error || 'Falha no envio da imagem');
            onChange(json.url);
            onArquivo?.(arquivo);
            if (formato === 'capa') onPosicaoY?.(50);
            toast.success(`${rotulo} enviada. Clique em Salvar para aplicar na loja.`);
        } catch (err: any) {
            toast.error(err.message || 'Erro ao enviar a imagem');
        } finally {
            setEnviando(false);
        }
    };

    // Arrastar para cima/baixo move o enquadramento (object-position Y)
    const iniciarArrasto = (e: React.PointerEvent<HTMLDivElement>) => {
        if (formato !== 'capa' || !valor || !onPosicaoY) return;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        arrasto.current = { y: e.clientY, inicial: posicaoY, altura: e.currentTarget.clientHeight };
        setArrastando(true);
    };
    const moverArrasto = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!arrasto.current || !onPosicaoY) return;
        const delta = ((e.clientY - arrasto.current.y) / arrasto.current.altura) * 100;
        // arrastar a imagem para baixo mostra mais do topo (Y diminui)
        onPosicaoY(Math.round(Math.min(100, Math.max(0, arrasto.current.inicial - delta))));
    };
    const terminarArrasto = () => {
        arrasto.current = null;
        setArrastando(false);
    };

    const prevLogo = 'w-32 h-32 rounded-2xl';
    const prevCapa = 'w-full aspect-video max-h-[360px] rounded-xl';

    return (
        <div>
            <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-900">{rotulo}</h3>
                    <p className="text-sm text-gray-500 mt-0.5">{dica}</p>
                </div>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={enviando}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                >
                    {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
                    {valor ? 'Trocar imagem' : 'Enviar imagem'}
                </button>
            </div>

            <div
                className={`relative mt-3 overflow-hidden border border-gray-200 bg-gray-50 select-none ${formato === 'logo' ? prevLogo : prevCapa} ${formato === 'capa' && valor ? (arrastando ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
                onPointerDown={iniciarArrasto}
                onPointerMove={moverArrasto}
                onPointerUp={terminarArrasto}
                onPointerCancel={terminarArrasto}
            >
                {valor ? (
                    <img
                        src={valor}
                        alt={rotulo}
                        draggable={false}
                        className={formato === 'logo' ? 'w-full h-full object-contain p-2' : 'w-full h-full object-cover pointer-events-none'}
                        style={formato === 'capa' ? { objectPosition: `50% ${posicaoY}%` } : undefined}
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:text-gray-500"
                    >
                        {enviando ? <Loader2 className="w-6 h-6 animate-spin" /> : <ImagePlus className="w-6 h-6" />}
                        <span className="text-xs">Clique para enviar</span>
                    </button>
                )}

                {valor && !enviando && (
                    <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onChange('')}
                        title={`Remover ${rotulo.toLowerCase()}`}
                        aria-label={`Remover ${rotulo.toLowerCase()}`}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 shadow text-gray-500 hover:text-red-600 flex items-center justify-center"
                    >
                        <Trash2 className="w-4 h-4" />
                    </button>
                )}

                {formato === 'capa' && valor && (
                    <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white">
                        <Move className="w-3 h-3" /> Arraste para cima ou para baixo para ajustar
                    </span>
                )}
            </div>

            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={enviar} />
        </div>
    );
}
