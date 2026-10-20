'use client';

import { useState, useEffect } from 'react';
import { superAdminService } from '@/services/superadmin.service';
import { Settings, ToggleLeft } from 'lucide-react';
import toast from 'react-hot-toast';

interface Feature {
    chave: string;
    habilitada: boolean;
    label: string;
}

function Switch({ checked, onChange, disabled }: { checked: boolean; onChange: () => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            disabled={disabled}
            onClick={onChange}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-50 ${checked ? 'bg-indigo-600' : 'bg-gray-200'
                }`}
        >
            <span
                className={`pointer-events-none block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
            />
        </button>
    );
}

export default function ConfiguracoesFeatures() {
    const [features, setFeatures] = useState<Feature[]>([]);
    const [loading, setLoading] = useState(true);
    const [salvando, setSalvando] = useState<string | null>(null);

    const carregar = async () => {
        setLoading(true);
        try {
            const data = await superAdminService.listarFeatures();
            setFeatures(data.features);
        } catch (error) {
            toast.error('Erro ao carregar features');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        carregar();
    }, []);

    const alternar = async (feature: Feature) => {
        const novoValor = !feature.habilitada;
        setSalvando(feature.chave);
        setFeatures((prev) => prev.map((f) => (f.chave === feature.chave ? { ...f, habilitada: novoValor } : f)));
        try {
            await superAdminService.atualizarFeature(feature.chave, novoValor);
            toast.success(`${feature.label} ${novoValor ? 'ativado' : 'desativado'} para todos os clientes`);
        } catch (error) {
            setFeatures((prev) => prev.map((f) => (f.chave === feature.chave ? { ...f, habilitada: !novoValor } : f)));
            toast.error('Erro ao atualizar feature');
        } finally {
            setSalvando(null);
        }
    };

    return (
        <div className="space-y-6 pb-12">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                    <Settings className="w-6 h-6 text-indigo-600" /> Features da Plataforma
                </h1>
                <p className="text-sm text-gray-500 mt-1 font-medium">
                    Liga e desliga módulos do painel para todos os clientes de uma vez. Pedidos, Cardápio Online, Mesas e QR Code e Configurações são sempre liberados — não aparecem aqui.
                </p>
            </div>

            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm divide-y divide-gray-50">
                {loading ? (
                    <div className="px-6 py-12 flex justify-center">
                        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                    </div>
                ) : (
                    features.map((feature) => (
                        <div key={feature.chave} className="px-6 py-5 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div className={`p-2.5 rounded-xl ${feature.habilitada ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-400'}`}>
                                    <ToggleLeft className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-900">{feature.label}</p>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {feature.habilitada ? 'Visível no menu de todos os clientes' : 'Oculto e bloqueado para todos os clientes'}
                                    </p>
                                </div>
                            </div>
                            <Switch
                                checked={feature.habilitada}
                                disabled={salvando === feature.chave}
                                onChange={() => alternar(feature)}
                            />
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
