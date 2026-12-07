'use client';
import { Cake } from 'lucide-react';
import { QuadroProducao } from '@/components/painel/QuadroProducao';

export default function SobremesasPage() {
    return (
        <QuadroProducao
            titulo="Sobremesas"
            icone={<Cake className="w-6 h-6 text-pink-600" />}
            destino="SOBREMESAS"
            slaAtencaoMin={5}
            slaUrgenteMin={10}
        />
    );
}
