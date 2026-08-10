'use client';

import { useState } from 'react';
import { Zap, Image as ImageIcon } from 'lucide-react';
import AutomacoesPage from '../automacoes/page';
import BannersPage from '../banners/page';

type Aba = 'automacoes' | 'banners';

const ABAS: Array<{ id: Aba; label: string; icon: typeof Zap }> = [
    { id: 'automacoes', label: 'Automações', icon: Zap },
    { id: 'banners', label: 'Banners', icon: ImageIcon },
];

export default function CampanhasPage() {
    const [aba, setAba] = useState<Aba>('automacoes');

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Campanhas</h1>
                <p className="text-gray-500 text-sm mt-0.5">Automações e banners promocionais, num lugar só</p>
            </div>

            <div className="flex items-center gap-1 border-b border-gray-200">
                {ABAS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        onClick={() => setAba(id)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                            aba === id
                                ? 'border-[#e9463c] text-[#e9463c]'
                                : 'border-transparent text-gray-500 hover:text-gray-800'
                        }`}
                    >
                        <Icon className="w-4 h-4" />
                        {label}
                    </button>
                ))}
            </div>

            {aba === 'automacoes' && <AutomacoesPage />}
            {aba === 'banners' && <BannersPage />}
        </div>
    );
}
