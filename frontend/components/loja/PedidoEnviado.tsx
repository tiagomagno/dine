'use client';

/**
 * Confirmação em tela cheia depois de enviar o pedido: o aviso rápido passava
 * despercebido e o cliente ficava na dúvida se tinha ido. Só fecha por ação
 * dele.
 */
import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

export interface ItemEnviado {
    quantidade: number;
    produto: { nome: string };
    adicionaisLabels?: string[];
    ingredientesRemovidos?: string[];
    observacoes?: string;
}

interface Props {
    itens: ItemEnviado[];
    mesa?: string;
    onAcompanhar: () => void;
    onFechar: () => void;
}

export function PedidoEnviado({ itens, mesa, onAcompanhar, onFechar }: Props) {
    const botao = useRef<HTMLButtonElement | null>(null);

    useEffect(() => {
        botao.current?.focus();
        const fecharEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
        document.addEventListener('keydown', fecharEsc);
        return () => document.removeEventListener('keydown', fecharEsc);
    }, [onFechar]);

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pedido-enviado-titulo"
            className="fixed inset-0 z-[60] bg-white dark:bg-neutral-950 flex flex-col items-center overflow-y-auto px-6 py-10"
        >
            <div className="my-auto w-full max-w-sm flex flex-col items-center text-center">
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                    className="w-24 h-24 rounded-full bg-green-500 flex items-center justify-center shadow-lg"
                >
                    <Check className="w-14 h-14 text-white" strokeWidth={3} />
                </motion.div>

                <h2 id="pedido-enviado-titulo" className="font-loja uppercase text-4xl leading-none text-gray-900 dark:text-white mt-6">
                    Pedido enviado!
                </h2>
                {mesa && <p className="text-sm font-semibold text-gray-500 dark:text-neutral-400 mt-2">{mesa}</p>}

                <ul className="w-full mt-6 text-left rounded-2xl border border-gray-100 dark:border-neutral-800 divide-y divide-gray-100 dark:divide-neutral-800">
                    {itens.map((item, i) => {
                        const detalhes = [
                            ...(item.adicionaisLabels ?? []),
                            ...(item.ingredientesRemovidos ?? []).map((x) => `sem ${x}`),
                            ...(item.observacoes ? [item.observacoes] : []),
                        ].join(' · ');
                        return (
                            <li key={i} className="px-4 py-3 text-gray-900 dark:text-white">
                                <span className="font-bold">{item.quantidade}x</span> {item.produto.nome}
                                {detalhes && <span className="block text-xs text-gray-500 dark:text-neutral-400">{detalhes}</span>}
                            </li>
                        );
                    })}
                </ul>

                <p className="text-sm text-gray-500 dark:text-neutral-400 mt-4">Avisamos aqui quando ficar pronto.</p>

                <button
                    ref={botao}
                    onClick={onAcompanhar}
                    className="w-full mt-6 bg-[var(--cor-botao)] text-white py-4 rounded-xl font-bold text-lg hover:opacity-90 active:scale-95 transition-transform"
                >
                    Acompanhar pedido
                </button>
                <button onClick={onFechar} className="w-full mt-2 py-3 font-semibold text-gray-600 dark:text-neutral-300">
                    Voltar ao cardápio
                </button>
            </div>
        </div>
    );
}
