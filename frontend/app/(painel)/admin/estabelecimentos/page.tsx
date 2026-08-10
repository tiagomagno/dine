'use client';

import { useState, useEffect } from 'react';
import { Store, MapPin, Building, Plus, Copy, Edit2, CheckCircle2, Truck, Globe } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import AreasEntregaPage from '../areas-entrega/page';
import CanaisPage from '../canais/page';

type Aba = 'dados' | 'entrega' | 'canais';

function EstabelecimentosDados() {
    const router = useRouter();
    const [estabelecimentos, setEstabelecimentos] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [duplicando, setDuplicando] = useState<number | null>(null);

    useEffect(() => {
        carregarEstabelecimentos();
    }, []);

    const carregarEstabelecimentos = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                router.replace('/auth/login');
                return;
            }

            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
            const baseUrl = apiUrl.replace(/\/api\/?$/, '');

            // Simulação de busca dos estabelecimentos da conta (por enquanto busca os dados do me e coloca em um array)
            // Futuramente seria uma rota específica para listar todas as filiais/estabelecimentos da conta
            const response = await fetch(`${baseUrl}/api/auth/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                const data = await response.json();
                const est = data?.workspaces?.[0]?.estabelecimento;
                if (est) {
                    setEstabelecimentos([{ ...est, id_virtual: 1 }]);
                }
            }
        } catch (error) {
            console.error('Erro ao carregar estabelecimentos:', error);
            toast.error('Não foi possível carregar seus estabelecimentos.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDuplicar = (est: any) => {
        // Simulando a duplicação
        setDuplicando(est.id_virtual);

        setTimeout(() => {
            const novo = {
                ...est,
                id_virtual: Date.now(),
                nome: `${est.nome} (Cópia)`,
            };
            setEstabelecimentos(prev => [...prev, novo]);
            setDuplicando(null);
            toast.success('Estabelecimento duplicado com sucesso! Agora você pode editar as informações.');
        }, 1500);
    };

    if (isLoading) {
        return (
            <div className="flex-1 flex flex-col justify-center items-center h-[40vh]">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                <p className="mt-4 text-neutral-500 font-medium">Carregando estabelecimentos...</p>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div>
                    <h2 className="text-xl font-bold text-neutral-900 font-display">Meus Estabelecimentos</h2>
                    <p className="text-neutral-500 mt-1">Gerencie suas lojas, filiais e marcas em um só lugar.</p>
                </div>
                <button className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-medium shadow-sm transition-all active:scale-95 flex items-center gap-2 w-fit">
                    <Plus className="w-5 h-5" />
                    Novo Estabelecimento
                </button>
            </div>

            {/* Grid de Estabelecimentos */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {estabelecimentos.map((est) => (
                    <div key={est.id_virtual} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow group">
                        {/* Card Header (Capa) */}
                        <div className="h-24 bg-gradient-to-r from-neutral-100 to-neutral-200 relative flex items-center justify-center">
                            <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-green-600 flex items-center gap-1 shadow-sm">
                                <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                                Ativo
                            </div>
                            <Store className="w-8 h-8 text-neutral-400 opacity-50" />
                        </div>

                        {/* Card Body */}
                        <div className="p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-lg font-bold text-neutral-900 line-clamp-1" title={est.nome}>{est.nome || 'Meu Negócio'}</h3>
                                    <div className="flex items-center gap-1.5 text-neutral-500 text-sm mt-1">
                                        <Building className="w-3.5 h-3.5" />
                                        <span>CNPJ: {est.cnpj || 'Não informado'}</span>
                                    </div>
                                </div>
                                <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                                    {(est.nome || 'M').charAt(0).toUpperCase()}
                                </div>
                            </div>

                            <div className="space-y-2 mb-6">
                                <div className="flex items-start gap-2 text-sm text-neutral-600">
                                    <MapPin className="w-4 h-4 text-neutral-400 mt-0.5 shrink-0" />
                                    <span className="line-clamp-2">
                                        {est.cidade ? `${est.cidade} - ${est.estado}` : 'Endereço não configurado'}
                                    </span>
                                </div>
                                <div className="flex items-start gap-2 text-sm text-neutral-600">
                                    <CheckCircle2 className="w-4 h-4 text-neutral-400 mt-0.5 shrink-0" />
                                    <span className="line-clamp-1">
                                        {est.operaDelivery ? 'Delivery ativo' : 'Sem delivery'}
                                    </span>
                                </div>
                            </div>

                            {/* Ações */}
                            <div className="pt-4 border-t border-neutral-100 flex items-center gap-2">
                                <button
                                    onClick={() => router.push('/boas-vindas')}
                                    className="flex-1 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
                                >
                                    <Edit2 className="w-4 h-4" />
                                    Editar
                                </button>
                                <button
                                    onClick={() => handleDuplicar(est)}
                                    disabled={duplicando === est.id_virtual}
                                    className="flex-1 border border-neutral-200 hover:bg-neutral-50 text-neutral-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    {duplicando === est.id_virtual ? (
                                        <div className="w-4 h-4 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin"></div>
                                    ) : (
                                        <>
                                            <Copy className="w-4 h-4" />
                                            Duplicar
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

const ABAS: Array<{ id: Aba; label: string; icon: typeof Store }> = [
    { id: 'dados', label: 'Estabelecimentos', icon: Store },
    { id: 'entrega', label: 'Área de Entrega', icon: Truck },
    { id: 'canais', label: 'Canais de Venda', icon: Globe },
];

export default function EstabelecimentosPage() {
    const [aba, setAba] = useState<Aba>('dados');

    return (
        <div className="flex-1 overflow-y-auto bg-neutral-50 p-6 md:p-8">
            <div className="max-w-6xl mx-auto">
                <div className="flex items-center gap-1 mb-8 border-b border-neutral-200">
                    {ABAS.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setAba(id)}
                            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                                aba === id
                                    ? 'border-primary text-primary'
                                    : 'border-transparent text-neutral-500 hover:text-neutral-800'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            {label}
                        </button>
                    ))}
                </div>

                {aba === 'dados' && <EstabelecimentosDados />}
                {aba === 'entrega' && <AreasEntregaPage />}
                {aba === 'canais' && <CanaisPage />}
            </div>
        </div>
    );
}
