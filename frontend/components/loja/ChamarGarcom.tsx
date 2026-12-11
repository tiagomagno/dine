'use client';

/**
 * Botão flutuante da loja. Depois do toque vira "Garçom avisado" até alguém
 * atender — assim ninguém precisa apertar de novo.
 */
import { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { toast } from 'react-hot-toast';

export function ChamarGarcom({ chamando, contaPedida = false, onChamar }: { chamando: boolean; contaPedida?: boolean; onChamar: () => Promise<void> }) {
    const [enviando, setEnviando] = useState(false);

    const chamar = async () => {
        setEnviando(true);
        try {
            await onChamar();
            toast.success('Garçom avisado!');
        } catch {
            toast.error('Não foi possível chamar. Tente de novo.');
        } finally {
            setEnviando(false);
        }
    };

    return (
        <button
            type="button"
            onClick={chamar}
            disabled={chamando || enviando}
            className={`fixed right-4 bottom-24 md:bottom-6 z-20 flex items-center gap-2 pl-3.5 pr-4 py-3 rounded-full text-sm font-bold shadow-lg active:scale-95 transition-transform ${chamando
                ? 'bg-white dark:bg-neutral-800 text-green-600 dark:text-green-400 border border-gray-200 dark:border-white/10'
                : 'bg-[var(--cor-botao)] text-white'}`}
        >
            {chamando ? <Check className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
            {contaPedida ? 'Conta pedida' : chamando ? 'Garçom avisado' : enviando ? 'Chamando…' : 'Chamar garçom'}
        </button>
    );
}
