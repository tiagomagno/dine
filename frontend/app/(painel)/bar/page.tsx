'use client';
import { Wine } from 'lucide-react';
import { QuadroProducao } from '@/components/painel/QuadroProducao';

export default function BarPage() {
    return (
        <QuadroProducao
            titulo="Bar"
            icone={<Wine className="w-6 h-6 text-purple-600" />}
            destino="BAR"
            slaAtencaoMin={5}
            slaUrgenteMin={10}
        />
    );
}
