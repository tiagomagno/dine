'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, MapPin, Clock, DollarSign, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface AreaEntrega {
    id: string;
    bairro: string;
    taxaEntrega: number;
    pedidoMinimo?: number;
    tempoEstimadoMin: number;
    ativo: boolean;
    createdAt: string;
}

const FORM_VAZIO = {
    bairro: '', taxaEntrega: '', pedidoMinimo: '', tempoEstimadoMin: '',
};

export default function AreasEntregaPage() {
    const router = useRouter();
    const [areas, setAreas] = useState<AreaEntrega[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [form, setForm] = useState(FORM_VAZIO);

    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
    const headers = () => ({
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    });

    useEffect(() => { carregarAreas(); }, []);

    const carregarAreas = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const res = await fetch(`${apiUrl}/api/areas-entrega`, { headers: headers() });
            if (res.status === 401) { router.push('/auth/login'); return; }
            if (res.ok) setAreas(await res.json());
        } catch { toast.error('Erro ao carregar áreas de entrega'); }
        finally { setLoading(false); }
    };

    const salvar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.bairro.trim() || !form.taxaEntrega || !form.tempoEstimadoMin) {
            toast.error('Bairro, taxa de entrega e tempo estimado são obrigatórios');
            return;
        }
        setSalvando(true);
        try {
            const payload = {
                bairro: form.bairro.trim(),
                taxaEntrega: parseFloat(form.taxaEntrega),
                pedidoMinimo: form.pedidoMinimo ? parseFloat(form.pedidoMinimo) : undefined,
                tempoEstimadoMin: parseInt(form.tempoEstimadoMin),
            };
            const res = await fetch(`${apiUrl}/api/areas-entrega`, {
                method: 'POST', headers: headers(), body: JSON.stringify(payload),
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Erro'); }
            const nova = await res.json();
            setAreas(prev => [...prev, nova].sort((a, b) => a.bairro.localeCompare(b.bairro)));
            setShowModal(false);
            setForm(FORM_VAZIO);
            toast.success('Área de entrega criada!');
        } catch (e: any) { toast.error(e.message || 'Erro ao criar área de entrega'); }
        finally { setSalvando(false); }
    };

    const toggleAtivo = async (area: AreaEntrega) => {
        const res = await fetch(`${apiUrl}/api/areas-entrega/${area.id}`, {
            method: 'PUT', headers: headers(), body: JSON.stringify({ ativo: !area.ativo }),
        });
        if (res.ok) {
            setAreas(prev => prev.map(a => a.id === area.id ? { ...a, ativo: !a.ativo } : a));
            toast.success(area.ativo ? 'Área desativada' : 'Área ativada');
        }
    };

    const deletar = async (id: string) => {
        if (!confirm('Remover esta área de entrega?')) return;
        const res = await fetch(`${apiUrl}/api/areas-entrega/${id}`, { method: 'DELETE', headers: headers() });
        if (res.ok) { setAreas(prev => prev.filter(a => a.id !== id)); toast.success('Área removida'); }
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <LoadingSpinner size="lg" />
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Áreas de Entrega</h1>
                    <p className="text-gray-500 text-sm mt-0.5">Defina a taxa e o tempo estimado de entrega por bairro</p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-[#e9463c] text-white rounded-xl font-semibold hover:bg-[#d42e24] transition-colors shadow-sm"
                >
                    <Plus className="w-5 h-5" />
                    Nova Área
                </button>
            </div>

            {areas.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center">
                    <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="font-semibold text-gray-600 mb-1">Nenhuma área de entrega cadastrada</h3>
                    <p className="text-gray-400 text-sm">Sem áreas cadastradas, a loja usa a taxa fixa definida em Configurações</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {areas.map(area => (
                        <div key={area.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4 text-gray-400" />
                                    <span className="font-bold text-lg text-gray-900">{area.bairro}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => toggleAtivo(area)} className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${area.ativo ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                                        {area.ativo ? 'Ativa' : 'Inativa'}
                                    </button>
                                    <button onClick={() => deletar(area.id)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5 bg-[#e9463c]/10 text-[#e9463c] px-3 py-1.5 rounded-lg">
                                    <DollarSign className="w-4 h-4" />
                                    <span className="font-bold">R$ {Number(area.taxaEntrega).toFixed(2)}</span>
                                </div>
                                {area.pedidoMinimo && (
                                    <span className="text-xs text-gray-500">mín. R$ {Number(area.pedidoMinimo).toFixed(2)}</span>
                                )}
                            </div>

                            <div className="flex items-center gap-1 text-xs text-gray-500">
                                <Clock className="w-3.5 h-3.5" />
                                {area.tempoEstimadoMin} min estimados
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Modal nova área */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="font-bold text-lg text-gray-900">Nova Área de Entrega</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 rounded-full bg-gray-100 hover:bg-gray-200">
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        <form onSubmit={salvar} className="p-5 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Bairro <span className="text-red-500">*</span></label>
                                    <input
                                        value={form.bairro}
                                        onChange={e => setForm(p => ({ ...p, bairro: e.target.value }))}
                                        placeholder="Ex: Centro"
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Taxa de entrega (R$) <span className="text-red-500">*</span></label>
                                    <input
                                        type="number" min="0" step="0.01"
                                        value={form.taxaEntrega}
                                        onChange={e => setForm(p => ({ ...p, taxaEntrega: e.target.value }))}
                                        placeholder="8,00"
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Tempo estimado (min) <span className="text-red-500">*</span></label>
                                    <input
                                        type="number" min="1"
                                        value={form.tempoEstimadoMin}
                                        onChange={e => setForm(p => ({ ...p, tempoEstimadoMin: e.target.value }))}
                                        placeholder="45"
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Pedido mínimo (R$)</label>
                                    <input
                                        type="number" min="0" step="0.01"
                                        value={form.pedidoMinimo}
                                        onChange={e => setForm(p => ({ ...p, pedidoMinimo: e.target.value }))}
                                        placeholder="Usar o pedido mínimo geral"
                                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50">
                                    Cancelar
                                </button>
                                <button type="submit" disabled={salvando} className="flex-1 px-4 py-2.5 bg-[#e9463c] text-white rounded-xl font-bold hover:bg-[#d42e24] disabled:opacity-70 flex items-center justify-center gap-2">
                                    {salvando ? <><Loader2 className="w-4 h-4 animate-spin" /> Salvando...</> : 'Criar Área'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
