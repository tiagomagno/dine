'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';

interface TermosModalProps {
    isOpen: boolean;
    onClose: () => void;
}

/**
 * Texto reaproveitado da etapa "Termos" do wizard de boas-vindas
 * (`boas-vindas/page.tsx`, Step5) — mesmo conteúdo, um único lugar.
 */
export default function TermosModal({ isOpen, onClose }: TermosModalProps) {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Termos de Uso e Política de Privacidade"
            onClick={onClose}
        >
            <div
                className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between p-5 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900">Termos de Uso e Política de Privacidade</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar"
                        className="text-gray-400 hover:text-gray-600 transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="overflow-y-auto p-5 text-sm text-gray-600 leading-relaxed space-y-4 scrollbar-thin">
                    <p className="text-xs font-semibold text-amber-600 bg-amber-50 rounded-lg px-3 py-2">
                        Versão provisória, em revisão — este texto ainda será substituído pelo conteúdo jurídico definitivo.
                    </p>
                    <p className="font-bold text-gray-900 text-base">1. Introdução</p>
                    <p>
                        Bem-vindo à DINE Gestão Gastronômica. Estes Termos de Uso regulam o acesso e utilização da
                        nossa plataforma SaaS. Ao criar uma conta, você concorda com o tratamento de seus dados
                        pessoais conforme descrito em nossa Política de Privacidade.
                    </p>
                    <p className="font-bold text-gray-900 text-base">2. Dados e Privacidade (LGPD)</p>
                    <p>
                        Em conformidade com a Lei Geral de Proteção de Dados (LGPD), garantimos transparência sobre
                        como coletamos, usamos e protegemos suas informações. Seus dados serão utilizados apenas para
                        fins de prestação de serviço e melhoria da experiência do usuário.
                    </p>
                    <p className="font-bold text-gray-900 text-base">3. Responsabilidades do Usuário</p>
                    <p>
                        O usuário é responsável por manter a confidencialidade de suas credenciais de acesso e por
                        todas as atividades que ocorram sob sua conta. Notifique-nos imediatamente sobre qualquer uso
                        não autorizado.
                    </p>
                    <p className="font-bold text-gray-900 text-base">4. Disposições Finais</p>
                    <p>
                        O uso contínuo de nossos serviços constitui aceitação destes termos. Reservamo-nos o direito
                        de modificar estes termos a qualquer momento, com aviso prévio aos usuários.
                    </p>
                </div>
            </div>
        </div>
    );
}
