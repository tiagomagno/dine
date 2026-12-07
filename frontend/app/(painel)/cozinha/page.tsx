'use client';
import { ChefHat } from 'lucide-react';
import { QuadroProducao } from '@/components/painel/QuadroProducao';

export default function CozinhaPage() {
    return (
        <QuadroProducao
            titulo="Cozinha"
            icone={<ChefHat className="w-6 h-6 text-orange-500" />}
            destino="COZINHA"
            slaAtencaoMin={10}
            slaUrgenteMin={15}
        />
    );
}
