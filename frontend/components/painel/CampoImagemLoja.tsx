'use client';

import { useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { ImagePlus, Loader2, Trash2 } from 'lucide-react';

interface Props {
    rotulo: string;
    dica: string;
    valor: string;
    onChange: (url: string) => void;
    /** 'logo' = quadrado; 'capa' = faixa larga */
    formato: 'logo' | 'capa';
}

const TAMANHO_MAX = 5 * 1024 * 1024; // mesmo limite do backend

/** Envia uma imagem para /api/upload/image e devolve a URL pelo onChange. */
export function CampoImagemLoja({ rotulo, dica, valor, onChange, formato }: Props) {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [enviando, setEnviando] = useState(false);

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
            toast.success(`${rotulo} enviada. Clique em Salvar para aplicar na loja.`);
        } catch (err: any) {
            toast.error(err.message || 'Erro ao enviar a imagem');
        } finally {
            setEnviando(false);
        }
    };

    const caixaPrevia = formato === 'logo'
        ? 'w-24 h-24 rounded-2xl'
        : 'w-full max-w-md h-28 rounded-xl';

    return (
        <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">{rotulo}</label>
            <p className="text-xs text-gray-500 mb-3">{dica}</p>
            <div className={`flex ${formato === 'logo' ? 'items-center' : 'flex-col items-start'} gap-4`}>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={enviando}
                    className={`${caixaPrevia} shrink-0 border-2 border-dashed border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center hover:border-[#e9463c]/50 transition-colors disabled:opacity-60`}
                    aria-label={valor ? `Trocar ${rotulo.toLowerCase()}` : `Enviar ${rotulo.toLowerCase()}`}
                >
                    {enviando ? (
                        <Loader2 className="w-6 h-6 text-gray-400 animate-spin" />
                    ) : valor ? (
                        <img src={valor} alt={rotulo} className="w-full h-full object-cover" />
                    ) : (
                        <ImagePlus className="w-6 h-6 text-gray-400" />
                    )}
                </button>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={enviando}
                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                    >
                        {valor ? 'Trocar imagem' : 'Enviar imagem'}
                    </button>
                    {valor && !enviando && (
                        <button
                            type="button"
                            onClick={() => onChange('')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                            <Trash2 className="w-4 h-4" />
                            Remover
                        </button>
                    )}
                </div>
            </div>
            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={enviar} />
        </div>
    );
}
