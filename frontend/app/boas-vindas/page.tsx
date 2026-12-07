'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import Image from 'next/image';
import Cookies from 'js-cookie';
import { motion, AnimatePresence } from 'framer-motion';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
import TermosModal from '@/components/TermosModal';
import StepNavigation from '@/components/onboarding/StepNavigation';

// ─── Tipos ───────────────────────────────────────────────────────────────────
interface RedeSocial {
    rede: string;
    valor: string;
}

interface FormData {
    // Step 1 — Dados do Negócio
    nomeFantasia: string;
    razaoSocial: string;
    cnpj: string;
    telefoneComercial: string;
    redesSociais: RedeSocial[];
    // Step 2 — Endereço
    cep: string;
    logradouro: string;
    numero: string;
    bairro: string;
    complemento: string;
    cidade: string;
    estado: string;
    // Step 3 — Responsável
    nomeGestor: string;
    emailGestor: string;
    senhaGestor: string;
    // Step 4 — Operação
    tipoNegocio: string;
    aceitaDelivery: boolean;
    raioEntrega: string;
    tempoMedioEntrega: string;
    aceitaRetirada: boolean;
    aceitaConsumoLocal: boolean;
    operaHospedado: boolean;
    horarioSegSex: string;
    horarioSabDom: string;
    horarioFeriado: string;
    // Step 5 — Termos
    aceitaTermos: boolean;
    aceitaPrivacidade: boolean;
    autorizaLgpd: boolean;
    receberNovidades: boolean;
}

const INITIAL_FORM: FormData = {
    nomeFantasia: '', razaoSocial: '', cnpj: '', telefoneComercial: '', redesSociais: [],
    cep: '', logradouro: '', numero: '', bairro: '', complemento: '',
    cidade: '', estado: 'SP',
    nomeGestor: '', emailGestor: '', senhaGestor: '',
    tipoNegocio: '',
    aceitaDelivery: true, raioEntrega: '5', tempoMedioEntrega: '45',
    aceitaRetirada: true, aceitaConsumoLocal: false, operaHospedado: false,
    horarioSegSex: '10:00 - 23:00', horarioSabDom: '11:00 - 00:00', horarioFeriado: '',
    aceitaTermos: false, aceitaPrivacidade: false, autorizaLgpd: false, receberNovidades: false,
};

const REDES_DISPONIVEIS = [
    { rede: 'instagram', label: 'Instagram', icon: 'photo_camera' },
    { rede: 'facebook', label: 'Facebook', icon: 'thumb_up' },
    { rede: 'tiktok', label: 'TikTok', icon: 'music_note' },
    { rede: 'site', label: 'Site / Cardápio', icon: 'language' },
] as const;

// ─── Tipo de negócio — presets sobre os flags operacionais já existentes ─────
// (aceitaConsumoLocal/aceitaDelivery/aceitaRetirada em `configuracoes` e
// `operaHospedado` no modelo Estabelecimento — ver design.md decisão 3)
const TIPOS_NEGOCIO = [
    {
        tipo: 'restaurante_bar', label: 'Restaurante/Bar', icon: 'restaurant',
        descricao: 'Consumo no local e retirada no balcão',
        aceitaConsumoLocal: true, aceitaDelivery: false, aceitaRetirada: true, operaHospedado: false,
    },
    {
        tipo: 'delivery_only', label: 'Delivery only', icon: 'two_wheeler',
        descricao: 'Só entrega, sem consumo no local',
        aceitaConsumoLocal: false, aceitaDelivery: true, aceitaRetirada: true, operaHospedado: false,
    },
    {
        tipo: 'hotel_hospedagem', label: 'Hotel/Hospedagem', icon: 'hotel',
        descricao: 'Hospedagem com consumo no local',
        aceitaConsumoLocal: true, aceitaDelivery: false, aceitaRetirada: false, operaHospedado: true,
    },
    {
        tipo: 'todos_canais', label: 'Todos os canais', icon: 'apps',
        descricao: 'Consumo local, delivery e retirada',
        aceitaConsumoLocal: true, aceitaDelivery: true, aceitaRetirada: true, operaHospedado: true,
    },
] as const;

// ─── Máscara de Telefone ─────────────────────────────────────────────────────
function maskTelefone(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 10) {
        return digits
            .replace(/^(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{4})(\d)/, '$1-$2');
    }
    return digits
        .replace(/^(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2');
}

// ─── Etapas do wizard (sidebar de navegação) ─────────────────────────────────
const TABS = [
    { step: 1, label: 'Dados do Negócio' },
    { step: 2, label: 'Endereço e Contato' },
    { step: 3, label: 'Operação' },
    { step: 4, label: 'Termos' },
];


// ─── Botões de navegação (padrão reutilizável) ────────────────────────────────
interface NavButtonsProps {
    onBack?: () => void;
    isLast?: boolean;
    isLoading?: boolean;
    backLabel?: string;
    nextLabel?: string;
}

function NavButtons({ onBack, isLast, isLoading, backLabel = 'Voltar', nextLabel = 'Próximo Passo' }: NavButtonsProps) {
    return (
        <div className="mt-auto pt-8 flex items-center justify-between gap-4 border-t border-gray-100">
            <button
                type="button"
                onClick={onBack}
                className="px-6 py-3 text-gray-600 font-medium hover:text-gray-900 transition-colors"
            >
                {backLabel}
            </button>
            <button
                type="submit"
                disabled={isLoading}
                className="bg-[#e9463c] hover:bg-[#d42e24] text-white font-semibold py-3 px-8 rounded-lg shadow-lg shadow-orange-500/20 flex items-center justify-center gap-2 group transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100"
            >
                {isLoading && <Loader2 className="animate-spin h-4 w-4" />}
                {nextLabel}
                {!isLast && (
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform text-xl">
                        arrow_forward
                    </span>
                )}
            </button>
        </div>
    );
}

// ─── STEP 1: Dados do Estabelecimento ────────────────────────────────────────
interface Step1Props {
    data: FormData;
    onChange: (field: keyof FormData, value: string | RedeSocial[]) => void;
    onNext: () => void;
}

function Step1({ data, onChange, onNext }: Step1Props) {
    const [mostrarSeletorRede, setMostrarSeletorRede] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.nomeFantasia.trim()) { toast.error('Nome Fantasia é obrigatório'); return; }
        if (!data.telefoneComercial.trim()) { toast.error('Telefone/WhatsApp é obrigatório'); return; }
        onNext();
    };

    const redesEscolhidas = data.redesSociais.map((r) => r.rede);
    const redesParaEscolher = REDES_DISPONIVEIS.filter((r) => !redesEscolhidas.includes(r.rede));

    const adicionarRede = (rede: string) => {
        onChange('redesSociais', [...data.redesSociais, { rede, valor: '' }]);
        setMostrarSeletorRede(false);
    };

    const atualizarRede = (rede: string, valor: string) => {
        onChange('redesSociais', data.redesSociais.map((r) => (r.rede === rede ? { ...r, valor } : r)));
    };

    const removerRede = (rede: string) => {
        onChange('redesSociais', data.redesSociais.filter((r) => r.rede !== rede));
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col flex-grow">
            <div className="mb-8">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Dados do Estabelecimento</h1>
                <p className="text-gray-500 text-lg">Preencha as informações básicas do seu negócio.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2" htmlFor="nome_fantasia">Nome Fantasia</label>
                    <input id="nome_fantasia" type="text" required value={data.nomeFantasia}
                        onChange={(e) => onChange('nomeFantasia', e.target.value)}
                        placeholder="Como seus clientes conhecem seu negócio?"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none shadow-sm" />
                </div>
                <div>
                    <div className="flex justify-between items-baseline mb-2">
                        <label className="block text-sm font-semibold text-gray-700" htmlFor="razao_social">Razão Social</label>
                        <span className="text-xs text-gray-400">Opcional</span>
                    </div>
                    <input id="razao_social" type="text" value={data.razaoSocial}
                        onChange={(e) => onChange('razaoSocial', e.target.value)}
                        placeholder="Nome jurídico da empresa"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none shadow-sm" />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2" htmlFor="cnpj">CNPJ / CPF</label>
                    <input id="cnpj" type="text" value={data.cnpj}
                        onChange={(e) => {
                            let v = e.target.value.replace(/\D/g, '');
                            if (v.length <= 11) {
                                v = v.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
                            } else {
                                v = v.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2').substring(0, 18);
                            }
                            onChange('cnpj', v);
                        }}
                        placeholder="00.000.000/0000-00 ou 000.000.000-00"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none shadow-sm" />
                </div>
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2" htmlFor="telefone_whatsapp">Telefone/WhatsApp</label>
                    <div className="relative">
                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xl">call</span>
                        <input id="telefone_whatsapp" type="tel" required value={data.telefoneComercial}
                            onChange={(e) => onChange('telefoneComercial', maskTelefone(e.target.value))}
                            placeholder="(00) 00000-0000"
                            maxLength={15}
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none shadow-sm" />
                    </div>
                </div>
            </div>

            {/* Redes Sociais */}
            <div className="mb-8">
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Redes Sociais <span className="text-xs text-gray-400 font-normal">(Opcional)</span>
                </label>
                <div className="space-y-3">
                    {data.redesSociais.map((r) => {
                        const meta = REDES_DISPONIVEIS.find((d) => d.rede === r.rede);
                        return (
                            <div key={r.rede} className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-gray-400 text-xl shrink-0">{meta?.icon ?? 'link'}</span>
                                <input
                                    type="text"
                                    value={r.valor}
                                    onChange={(e) => atualizarRede(r.rede, e.target.value)}
                                    placeholder={`${meta?.label ?? r.rede} — usuário ou link`}
                                    aria-label={meta?.label ?? r.rede}
                                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none" />
                                <button type="button" onClick={() => removerRede(r.rede)} aria-label={`Remover ${meta?.label ?? r.rede}`}
                                    className="text-gray-400 hover:text-red-500 transition-colors">
                                    <span className="material-symbols-outlined text-xl">close</span>
                                </button>
                            </div>
                        );
                    })}
                </div>

                {redesParaEscolher.length > 0 && (
                    <div className="mt-3">
                        <button type="button" onClick={() => setMostrarSeletorRede((v) => !v)}
                            className="flex items-center gap-2 text-sm font-semibold text-[#e9463c] hover:underline">
                            <span className="material-symbols-outlined text-lg">add_circle</span>
                            Adicionar rede social
                        </button>
                        <AnimatePresence>
                            {mostrarSeletorRede && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ duration: 0.15, ease: EASE_OUT }}
                                    style={{ transformOrigin: 'top left' }}
                                    // No fluxo (não flutuante): o card tem overflow-hidden e cortava a lista
                                    className="mt-2 w-56 bg-white border border-gray-200 rounded-lg shadow-lg py-1">
                                    {redesParaEscolher.map((r) => (
                                        <button key={r.rede} type="button" onClick={() => adicionarRede(r.rede)}
                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left">
                                            <span className="material-symbols-outlined text-lg text-gray-400">{r.icon}</span>
                                            {r.label}
                                        </button>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}
            </div>

            <div className="mt-auto pt-6 border-t border-gray-100 flex items-center justify-end">
                <button type="submit"
                    className="bg-[#e9463c] hover:bg-[#d42e24] text-white font-semibold py-3 px-8 rounded-lg shadow-md shadow-orange-500/20 flex items-center gap-2 group transition-[transform,background-color] duration-150 hover:-translate-y-0.5 active:scale-[0.97] active:translate-y-0">
                    Próximo Passo
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform text-xl">arrow_forward</span>
                </button>
            </div>
        </form>
    );
}

// ─── STEP 2: Endereço e Contato ───────────────────────────────────────────────
interface Step2Props {
    data: FormData;
    onChange: (field: keyof FormData, value: string) => void;
    onNext: () => void;
    onBack: () => void;
}

function Step2({ data, onChange, onNext, onBack }: Step2Props) {
    const [buscandoCep, setBuscandoCep] = useState(false);
    const [enderecoConfirmado, setEnderecoConfirmado] = useState(() => Boolean(data.logradouro && data.cidade));

    const buscarCep = async (cepParam?: string) => {
        const cepLimpo = (cepParam ?? data.cep).replace(/\D/g, '');
        if (cepLimpo.length !== 8) { toast.error('CEP inválido'); return; }

        setBuscandoCep(true);
        try {
            const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
            if (!res.ok) throw new Error('Falha no ViaCEP');
            const json = await res.json();

            if (json.erro) { toast.error('CEP não encontrado'); return; }

            onChange('logradouro', json.logradouro || '');
            onChange('bairro', json.bairro || '');
            onChange('estado', json.uf || '');
            onChange('cidade', json.localidade || '');
            setEnderecoConfirmado(true);

            toast.success('Endereço preenchido!');
        } catch (err) {
            console.error(err);
            toast.error('Erro ao buscar CEP');
        } finally {
            setBuscandoCep(false);
        }
    };

    const handleCepChange = (value: string) => {
        onChange('cep', value);
        const digits = value.replace(/\D/g, '');
        if (digits.length === 8) {
            buscarCep(value);
        } else if (enderecoConfirmado) {
            setEnderecoConfirmado(false);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.cep.replace(/\D/g, '').trim()) { toast.error('CEP é obrigatório'); return; }
        if (!data.logradouro.trim()) { toast.error('Endereço não encontrado — confira o CEP'); return; }
        if (!data.numero.trim()) { toast.error('Número é obrigatório'); return; }
        onNext();
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col flex-grow">
            <div className="mb-8">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Onde fica seu negócio?</h1>
                <p className="text-gray-500 text-lg">Precisamos do endereço para configurar sua área de entrega e contato.</p>
            </div>

            <div className="space-y-5">
                {/* CEP */}
                <div className="flex gap-4 items-end">
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="cep">
                            CEP <span className="text-[#e9463c]">*</span>
                        </label>
                        <div className="relative">
                            <input id="cep" type="text" required value={data.cep}
                                onChange={(e) => handleCepChange(e.target.value)}
                                placeholder="00000-000"
                                className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none" />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                                {buscandoCep
                                    ? <Loader2 className="h-5 w-5 animate-spin" />
                                    : <span className="material-symbols-outlined text-xl">search</span>
                                }
                            </span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1.5">Busca o endereço automaticamente ao completar os 8 dígitos.</p>
                    </div>
                    <div className="pb-8">
                        <a href="https://buscacepinter.correios.com.br/" target="_blank" rel="noreferrer"
                            className="text-sm text-[#e9463c] hover:underline font-medium">
                            Não sei meu CEP
                        </a>
                    </div>
                </div>

                {/* Endereço — resumo compacto (somente-leitura) após CEP encontrado */}
                {enderecoConfirmado && data.logradouro && (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 flex items-start gap-3">
                        <span className="material-symbols-outlined text-[#e9463c] text-xl mt-0.5">location_on</span>
                        <div className="flex-1">
                            <p className="text-sm font-semibold text-gray-900">{data.logradouro}, {data.bairro}</p>
                            <p className="text-sm text-gray-500">{data.cidade} - {data.estado}</p>
                        </div>
                        <button type="button" onClick={() => setEnderecoConfirmado(false)}
                            className="text-xs font-semibold text-[#e9463c] hover:underline shrink-0">
                            Trocar CEP
                        </button>
                    </div>
                )}

                {/* Número + Complemento */}
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="numero">Número</label>
                        <input id="numero" type="text" value={data.numero}
                            onChange={(e) => onChange('numero', e.target.value)}
                            placeholder="123"
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="complemento">
                            Complemento <span className="text-gray-400 font-normal text-xs">(Opcional)</span>
                        </label>
                        <input id="complemento" type="text" value={data.complemento}
                            onChange={(e) => onChange('complemento', e.target.value)}
                            placeholder="Apto, Sala..."
                            className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] text-gray-900 placeholder-gray-400 transition-all outline-none" />
                    </div>
                </div>
            </div>

            <NavButtons onBack={onBack} />
        </form>
    );
}

// ─── Placeholder Steps ────────────────────────────────────────────────────────
function StepPlaceholder({ title, subtitle, onBack, onNext, isLast = false, isLoading = false }: {
    title: string; subtitle: string; onBack: () => void; onNext: () => void; isLast?: boolean; isLoading?: boolean;
}) {
    const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); onNext(); };
    return (
        <form onSubmit={handleSubmit} className="flex flex-col flex-grow">
            <div className="mb-8">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">{title}</h1>
                <p className="text-gray-500 text-lg">{subtitle}</p>
            </div>
            <div className="flex-grow flex items-center justify-center">
                <div className="border-2 border-dashed border-gray-200 rounded-2xl px-12 py-16 text-center">
                    <span className="material-symbols-outlined text-5xl text-gray-300 mb-3 block">construction</span>
                    <p className="text-gray-400 text-sm">Este passo será implementado em breve.</p>
                </div>
            </div>
            <NavButtons onBack={onBack} isLast={isLast} isLoading={isLoading} nextLabel={isLast ? 'Concluir' : 'Próximo Passo'} />
        </form>
    );
}

// ─── Painéis direitos (sidebar) por step ─────────────────────────────────────
function SidebarStep1() {
    return (
        <div className="relative z-10 flex flex-col items-center text-center px-8 gap-5">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-xl overflow-hidden bg-white/10">
                <Image src="/logos/simbol-dine.svg" alt="DINE" width={48} height={48} />
            </div>
            <div>
                <p className="text-white font-bold text-2xl">DINE</p>
                <p className="text-white/50 text-sm mt-1">Gestão Gastronômica</p>
            </div>
            <div className="mt-2 flex flex-col gap-3 w-full text-left">
                {[
                    { icon: 'receipt_long', text: 'Comandas digitais em tempo real' },
                    { icon: 'groups', text: 'Controle por garçom, bar e cozinha' },
                    { icon: 'bar_chart', text: 'Relatórios e gestão simplificada' },
                ].map(({ icon, text }) => (
                    <div key={icon} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[#e9463c] text-lg">{icon}</span>
                        </div>
                        <span className="text-white/70 text-sm">{text}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function SidebarStep2() {
    return (
        <div className="relative z-10 w-full max-w-sm px-8">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-2xl">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-full bg-white/20 text-white flex items-center justify-center">
                        <span className="material-symbols-outlined">map</span>
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-xl">Localização</h3>
                        <p className="text-green-100/80 text-sm">Raio de entrega otimizado.</p>
                    </div>
                </div>
                {/* Map placeholder */}
                <div className="bg-black/20 rounded-xl h-40 relative mb-6 border border-white/5 overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center opacity-20">
                        <span className="material-symbols-outlined text-6xl text-white">location_on</span>
                    </div>
                    <div
                        className="absolute inset-0 opacity-10"
                        style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}
                    />
                    <div className="absolute top-1/2 left-1/2 w-3 h-3 bg-white rounded-full shadow-[0_0_20px_rgba(255,255,255,0.6)] -translate-x-1/2 -translate-y-1/2" />
                    <div className="absolute top-1/2 left-1/2 w-16 h-16 border border-white/30 rounded-full -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                </div>
                <p className="text-white/90 italic text-sm leading-relaxed">
                    "Definir a área de entrega correta aumentou nossas vendas em 25% logo no primeiro mês."
                </p>
                <div className="flex items-center gap-3 mt-4 border-t border-white/10 pt-4">
                    <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold text-white">JL</div>
                    <div>
                        <div className="text-white font-semibold text-xs">João Lima</div>
                        <div className="text-green-100/70 text-[10px]">Gerente da Pizzaria Bella</div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function SidebarStep3() {
    return (
        <div className="relative z-10 w-full max-w-sm px-8">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-2xl">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-full bg-white/20 text-white flex items-center justify-center">
                        <span className="material-symbols-outlined">shield</span>
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-xl">Conta Segura</h3>
                        <p className="text-green-100/80 text-sm">Proteção total dos seus dados.</p>
                    </div>
                </div>
                <div className="space-y-3 mb-6">
                    {[
                        { icon: 'lock', text: 'Acesso protegido por senha' },
                        { icon: 'key', text: 'Recuperação de conta por e-mail' },
                        { icon: 'admin_panel_settings', text: 'Permissões de administrador' },
                        { icon: 'verified_user', text: 'Dados criptografados' },
                    ].map(({ icon, text }) => (
                        <div key={icon} className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined text-[#e9463c] text-base">{icon}</span>
                            </div>
                            <span className="text-white/70 text-sm">{text}</span>
                        </div>
                    ))}
                </div>
                <div className="border-t border-white/10 pt-5">
                    <p className="text-white/90 italic text-sm leading-relaxed">
                        "Com o acesso centralizado, consigo gerenciar tudo de qualquer lugar com segurança."
                    </p>
                    <div className="flex items-center gap-3 mt-4">
                        <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center text-xs font-bold text-white">AM</div>
                        <div>
                            <div className="text-white font-semibold text-xs">Ana Machado</div>
                            <div className="text-green-100/70 text-[10px]">Proprietária do Café Aroma</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── STEP 4: Configuração Operacional ────────────────────────────────────────
interface Step4Props {
    data: FormData;
    onChange: (field: keyof FormData, value: string | boolean) => void;
    onNext: () => void;
    onBack: () => void;
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${checked ? 'bg-[#e9463c]' : 'bg-gray-200'
                }`}
        >
            <span
                className={`pointer-events-none block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
            />
        </button>
    );
}

function Step4({ data, onChange, onNext, onBack }: Step4Props) {
    const handleSubmit = (e: React.FormEvent) => { e.preventDefault(); onNext(); };
    const [pendingChange, setPendingChange] = useState<{ field: keyof FormData; value: boolean; isProfileChange: boolean } | null>(null);

    const handleToggle = (field: keyof FormData, v: boolean) => {
        // Se a mudança envolver Delivery ou Consumo Local, a gente mostra o aviso de perfil
        if (field === 'aceitaDelivery' || field === 'aceitaConsumoLocal') {
            setPendingChange({ field, value: v, isProfileChange: true });
        } else {
            onChange(field, v);
        }
    };

    const confirmChange = () => {
        if (pendingChange) {
            onChange(pendingChange.field, pendingChange.value);
            setPendingChange(null);
        }
    };

    const selecionarTipoNegocio = (preset: (typeof TIPOS_NEGOCIO)[number]) => {
        onChange('tipoNegocio', preset.tipo);
        onChange('aceitaConsumoLocal', preset.aceitaConsumoLocal);
        onChange('aceitaDelivery', preset.aceitaDelivery);
        onChange('aceitaRetirada', preset.aceitaRetirada);
        onChange('operaHospedado', preset.operaHospedado);
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col flex-grow relative">
            <div className="mb-8">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Configuração Operacional</h1>
                <p className="text-gray-500 text-lg">Defina como seu estabelecimento irá operar para otimizar o fluxo de pedidos.</p>
            </div>

            {/* Tipo de negócio */}
            <div className="mb-6">
                <label className="text-xs font-bold uppercase tracking-wide text-gray-500 block mb-3">Tipo de Negócio</label>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {TIPOS_NEGOCIO.map((preset) => {
                        const selecionado = data.tipoNegocio === preset.tipo;
                        return (
                            <button
                                key={preset.tipo}
                                type="button"
                                onClick={() => selecionarTipoNegocio(preset)}
                                aria-pressed={selecionado}
                                className={`min-w-0 text-left p-4 rounded-xl border-2 transition-colors duration-150 ${selecionado
                                    ? 'border-[#e9463c] bg-[#e9463c]/5'
                                    : 'border-gray-200 bg-white hover:border-[#e9463c]/40'
                                    }`}
                            >
                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${selecionado ? 'bg-[#e9463c] text-white' : 'bg-[#e9463c]/10 text-[#e9463c]'
                                    }`}>
                                    <span className="material-symbols-outlined text-lg">{preset.icon}</span>
                                </div>
                                <h3 className="font-bold text-sm text-gray-900 break-words">
                                    {/* Quebra depois da barra ("Hotel/" + "Hospedagem") em vez de no meio da palavra */}
                                    {preset.label.split('/').map((parte, i, partes) => (
                                        <span key={i}>{parte}{i < partes.length - 1 && <>/<wbr /></>}</span>
                                    ))}
                                </h3>
                                <p className="text-xs text-gray-500 mt-1">{preset.descricao}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="space-y-6">
                {/* Delivery */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="bg-[#e9463c]/10 text-[#e9463c] p-3 rounded-xl">
                                <span className="material-symbols-outlined text-2xl">two_wheeler</span>
                            </div>
                            <div>
                                <h3 className="font-bold text-lg text-gray-900">Aceita Delivery</h3>
                                <p className="text-sm text-gray-500">Entregas via motoboy próprio ou app</p>
                            </div>
                        </div>
                        <Toggle checked={data.aceitaDelivery} onChange={(v) => handleToggle('aceitaDelivery', v)} />
                    </div>
                    {data.aceitaDelivery && (
                        <div className="p-5 grid grid-cols-2 gap-4 bg-gray-50">
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Raio de entrega</label>
                                <div className="relative">
                                    <input
                                        type="number" min="1" max="100"
                                        value={data.raioEntrega}
                                        onChange={(e) => onChange('raioEntrega', e.target.value)}
                                        className="w-full rounded-lg border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] pl-4 pr-10 py-2.5 text-sm outline-none shadow-sm"
                                    />
                                    <span className="absolute right-3 top-2.5 text-gray-400 text-xs font-medium">km</span>
                                </div>
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-xs font-bold uppercase tracking-wide text-gray-500">Tempo médio</label>
                                <div className="relative">
                                    <input
                                        type="number" min="10" max="180"
                                        value={data.tempoMedioEntrega}
                                        onChange={(e) => onChange('tempoMedioEntrega', e.target.value)}
                                        className="w-full rounded-lg border border-gray-200 bg-white text-gray-900 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] pl-4 pr-10 py-2.5 text-sm outline-none shadow-sm"
                                    />
                                    <span className="absolute right-3 top-2.5 text-gray-400 text-xs font-medium">min</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Modalidades conjuntas (em vez da lista antiga que quebrava grid) */}
                <div className="space-y-3 flex-grow">
                    <label className="text-xs font-bold uppercase tracking-wide text-gray-500 block">Modalidades de Serviço</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div
                            onClick={() => handleToggle('aceitaRetirada', !data.aceitaRetirada)}
                            className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center justify-between hover:border-[#e9463c]/40 transition-colors duration-150 cursor-pointer group"
                        >
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg transition-colors ${data.aceitaRetirada ? 'bg-[#e9463c] text-white' : 'bg-[#e9463c]/10 text-[#e9463c]'}`}>
                                    <span className="material-symbols-outlined text-xl">shopping_bag</span>
                                </div>
                                <h3 className="font-bold text-sm text-gray-900">Retirada</h3>
                            </div>
                            <Toggle checked={data.aceitaRetirada} onChange={(v) => handleToggle('aceitaRetirada', v)} />
                        </div>
                        <div
                            onClick={() => handleToggle('aceitaConsumoLocal', !data.aceitaConsumoLocal)}
                            className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center justify-between hover:border-[#e9463c]/40 transition-colors duration-150 cursor-pointer group"
                        >
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg transition-colors ${data.aceitaConsumoLocal ? 'bg-[#e9463c] text-white' : 'bg-[#e9463c]/10 text-[#e9463c]'}`}>
                                    <span className="material-symbols-outlined text-xl">restaurant</span>
                                </div>
                                <h3 className="font-bold text-sm text-gray-900">Consumo Local</h3>
                            </div>
                            <Toggle checked={data.aceitaConsumoLocal} onChange={(v) => handleToggle('aceitaConsumoLocal', v)} />
                        </div>
                    </div>
                </div>

                {/* Horários */}
                <div className="space-y-3 pt-2 border-t border-gray-100 flex-grow">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wide text-gray-500 block">Horário de Funcionamento</label>
                    </div>
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100 mb-6">
                        {[
                            { icon: 'calendar_today', iconBg: 'bg-blue-100 text-blue-600', label: 'Segunda a Sexta', field: 'horarioSegSex' as const },
                            { icon: 'weekend', iconBg: 'bg-purple-100 text-purple-600', label: 'Sábado e Domingo', field: 'horarioSabDom' as const },
                            { icon: 'celebration', iconBg: 'bg-orange-100 text-orange-600', label: 'Feriados', field: 'horarioFeriado' as const },
                        ].map(({ icon, iconBg, label, field }) => (
                            <div key={field} className="flex flex-wrap items-center justify-between gap-3 p-4">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className={`w-8 h-8 rounded-full ${iconBg} flex items-center justify-center shrink-0`}>
                                        <span className="material-symbols-outlined text-sm">{icon}</span>
                                    </div>
                                    <span className="text-sm font-bold text-gray-900 whitespace-nowrap">{label}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <select
                                            aria-label={`${label} — horário de abertura`}
                                            value={data[field].split(' - ')[0] || '10:00'}
                                            onChange={(e) => {
                                                const end = data[field].split(' - ')[1] || '23:00';
                                                onChange(field, `${e.target.value} - ${end}`);
                                            }}
                                            className="appearance-none bg-none bg-white pl-3 pr-7 py-1.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:border-[#e9463c]/40 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none cursor-pointer transition-all"
                                        >
                                            {Array.from({ length: 24 }).map((_, i) => {
                                                const hr = i.toString().padStart(2, '0') + ':00';
                                                return <option key={hr} value={hr}>{hr}</option>;
                                            })}
                                        </select>
                                        <span className="material-symbols-outlined absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none text-base">expand_more</span>
                                    </div>
                                    <span className="text-gray-400 font-medium">às</span>
                                    <div className="relative">
                                        <select
                                            aria-label={`${label} — horário de fechamento`}
                                            value={data[field].split(' - ')[1] || '23:00'}
                                            onChange={(e) => {
                                                const start = data[field].split(' - ')[0] || '10:00';
                                                onChange(field, `${start} - ${e.target.value}`);
                                            }}
                                            className="appearance-none bg-none bg-white pl-3 pr-7 py-1.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:border-[#e9463c]/40 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none cursor-pointer transition-all"
                                        >
                                            {Array.from({ length: 24 }).map((_, i) => {
                                                const hr = i.toString().padStart(2, '0') + ':00';
                                                return <option key={hr} value={hr}>{hr}</option>;
                                            })}
                                        </select>
                                        <span className="material-symbols-outlined absolute right-1 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none text-base">expand_more</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* OVERLAY MODAL */}
            <AnimatePresence>
                {pendingChange && pendingChange.isProfileChange && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="fixed inset-0 z-50 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.2, ease: EASE_OUT }}
                            className="bg-white rounded-3xl p-8 max-w-[420px] w-full shadow-2xl relative overflow-hidden">
                            {/* Decorative background element */}
                            <div className="absolute top-0 right-0 w-32 h-32 bg-[#e9463c]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>

                            <div className="w-14 h-14 bg-[#e9463c]/10 text-[#e9463c] rounded-2xl flex items-center justify-center mb-6 relative z-10">
                                <span className="material-symbols-outlined text-2xl">published_with_changes</span>
                            </div>

                            <h3 className="text-xl font-bold text-gray-900 mb-3 relative z-10">
                                Mudança de Perfil Operacional
                            </h3>

                            <p className="text-gray-600 text-[15px] leading-relaxed mb-8 relative z-10">
                                Ao {pendingChange.value ? <strong className="text-green-600">habilitar</strong> : <strong className="text-red-500">desabilitar</strong>} essa chave, o sistema entende que a sua base de negócio deixará de ser {pendingChange.field === 'aceitaDelivery' ? 'exclusivamente Delivery' : 'exclusivamente Física'} e se tornará um perfil diferente, ativando novos recursos e desativando outros.
                                <br /><br />
                                Deseja confirmar a alteração de Perfil?
                            </p>

                            <div className="flex gap-3 relative z-10">
                                <button
                                    type="button"
                                    onClick={() => setPendingChange(null)}
                                    className="flex-1 px-5 py-3.5 border-2 border-gray-100 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-200 focus:ring-2 focus:ring-gray-100 transition-colors duration-150 active:scale-[0.97] font-bold text-sm"
                                >
                                    Manter como está
                                </button>
                                <button
                                    type="button"
                                    onClick={confirmChange}
                                    className="flex-1 px-5 py-3.5 bg-[#e9463c] hover:bg-[#d42e24] text-white rounded-xl shadow-[0_4px_12px_rgba(255,92,1,0.25)] hover:shadow-[0_6px_16px_rgba(255,92,1,0.3)] transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 active:scale-[0.97] active:translate-y-0 font-bold text-sm"
                                >
                                    Sim, Atualizar Perfil
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="mt-auto">
                <NavButtons onBack={onBack} />
            </div>
        </form>
    );
}

// ─── STEP 5: Termos e Privacidade ─────────────────────────────────────────────
interface Step5Props {
    data: FormData;
    onChange: (field: keyof FormData, value: boolean) => void;
    onNext: () => void;
    onBack: () => void;
    isLoading?: boolean;
}

function Step5({ data, onChange, onNext, onBack, isLoading }: Step5Props) {
    const [termosAbertos, setTermosAbertos] = useState(false);
    const podeFinalizar = data.aceitaTermos && data.aceitaPrivacidade && data.autorizaLgpd;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.aceitaTermos) { toast.error('Você precisa aceitar os Termos de Uso'); return; }
        if (!data.aceitaPrivacidade) { toast.error('Você precisa aceitar a Política de Privacidade'); return; }
        if (!data.autorizaLgpd) { toast.error('Você precisa autorizar o tratamento de dados (LGPD)'); return; }
        onNext();
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col flex-grow">
            <div className="mb-8">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-3">Termos e Privacidade</h1>
                <p className="text-gray-500 text-lg">Leia atentamente nossos termos antes de finalizar.</p>
            </div>

            {/* Texto dos Termos */}
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-5 mb-6">
                <div className="h-48 overflow-y-auto pr-2 text-sm text-gray-600 leading-relaxed space-y-4 scrollbar-thin">
                    <p className="font-bold text-gray-900 text-base">1. Introdução</p>
                    <p>Bem-vindo à DINE Gestão Gastronômica. Estes Termos de Uso regulam o acesso e utilização da nossa plataforma SaaS. Ao criar uma conta, você concorda com o tratamento de seus dados pessoais conforme descrito em nossa Política de Privacidade.</p>
                    <p className="font-bold text-gray-900 text-base">2. Dados e Privacidade (LGPD)</p>
                    <p>Em conformidade com a Lei Geral de Proteção de Dados (LGPD), garantimos transparência sobre como coletamos, usamos e protegemos suas informações. Seus dados serão utilizados apenas para fins de prestação de serviço e melhoria da experiência do usuário.</p>
                    <p className="font-bold text-gray-900 text-base">3. Responsabilidades do Usuário</p>
                    <p>O usuário é responsável por manter a confidencialidade de suas credenciais de acesso e por todas as atividades que ocorram sob sua conta. Notifique-nos imediatamente sobre qualquer uso não autorizado.</p>
                    <p className="font-bold text-gray-900 text-base">4. Disposições Finais</p>
                    <p>O uso contínuo de nossos serviços constitui aceitação destes termos. Reservamo-nos o direito de modificar estes termos a qualquer momento, com aviso prévio aos usuários.</p>
                </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-3 mb-6">
                {[
                    { field: 'aceitaTermos' as const, required: true, label: (<>Li e aceito os <button type="button" onClick={() => setTermosAbertos(true)} className="text-[#e9463c] font-semibold hover:underline">Termos de Uso</button></>) },
                    { field: 'aceitaPrivacidade' as const, required: true, label: (<>Aceito a <button type="button" onClick={() => setTermosAbertos(true)} className="text-[#e9463c] font-semibold hover:underline">Política de Privacidade</button></>) },
                    { field: 'autorizaLgpd' as const, required: true, label: 'Autorizo o tratamento de meus dados conforme a LGPD' },
                ].map(({ field, label }) => (
                    <label key={field} className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-gray-50 transition-colors">
                        <input
                            type="checkbox"
                            checked={data[field]}
                            onChange={(e) => onChange(field, e.target.checked)}
                            className="mt-0.5 h-5 w-5 rounded border-gray-300 text-[#e9463c] focus:ring-[#e9463c]/20 cursor-pointer"
                        />
                        <span className="text-sm font-medium text-gray-700">{label}</span>
                    </label>
                ))}
                <div className="border-t border-gray-100 pt-3">
                    <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-gray-50 transition-colors">
                        <input
                            type="checkbox"
                            checked={data.receberNovidades}
                            onChange={(e) => onChange('receberNovidades', e.target.checked)}
                            className="mt-0.5 h-5 w-5 rounded border-gray-300 text-[#e9463c] focus:ring-[#e9463c]/20 cursor-pointer"
                        />
                        <span className="text-sm text-gray-500">Desejo receber novidades e promoções por e-mail <span className="text-gray-400">(Opcional)</span></span>
                    </label>
                </div>
            </div>

            <div className="mt-auto pt-6 border-t border-gray-100 flex items-center justify-between gap-4">
                <button type="button" onClick={onBack} className="px-6 py-3 text-gray-600 font-medium hover:text-gray-900 transition-colors">
                    Voltar
                </button>
                <button
                    type="submit"
                    disabled={isLoading || !podeFinalizar}
                    className="bg-[#e9463c] hover:bg-[#d42e24] text-white font-semibold py-3 px-8 rounded-lg shadow-lg shadow-orange-500/20 flex items-center gap-2 group transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#e9463c]"
                >
                    {isLoading && <Loader2 className="animate-spin h-4 w-4" />}
                    Finalizar Cadastro
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform text-xl">arrow_forward</span>
                </button>
            </div>

            <TermosModal isOpen={termosAbertos} onClose={() => setTermosAbertos(false)} />
        </form>
    );
}

// ─── Sidebar Step 4 ───────────────────────────────────────────────────────────
function SidebarStep4() {
    return (
        <div className="relative z-10 w-full max-w-sm px-8">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-2xl">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-full bg-white/20 text-white flex items-center justify-center">
                        <span className="material-symbols-outlined">storefront</span>
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-xl">Operação Eficiente</h3>
                        <p className="text-green-100/80 text-sm">Configure cada detalhe do seu atendimento.</p>
                    </div>
                </div>
                <div className="space-y-3 mb-6">
                    {[
                        { icon: 'two_wheeler', text: 'Delivery com raio configurável' },
                        { icon: 'shopping_bag', text: 'Retirada no balcão' },
                        { icon: 'restaurant', text: 'Consumo no local' },
                        { icon: 'schedule', text: 'Horários por dia da semana' },
                    ].map(({ icon, text }) => (
                        <div key={icon} className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined text-[#e9463c] text-base">{icon}</span>
                            </div>
                            <span className="text-white/70 text-sm">{text}</span>
                        </div>
                    ))}
                </div>
                <div className="bg-green-500/10 border border-green-400/20 rounded-xl p-4">
                    <div className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-green-400 text-base mt-0.5">check_circle</span>
                        <p className="text-green-100/90 text-xs leading-relaxed">
                            O horário de funcionamento atualiza automaticamente o status Aberto/Fechado no sistema.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── Sidebar Step 5 ───────────────────────────────────────────────────────────
function SidebarStep5() {
    return (
        <div className="relative z-10 w-full max-w-sm px-8">
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-3xl p-8 shadow-2xl">
                <div className="flex items-center justify-center mb-6">
                    <div className="w-20 h-20 bg-green-500/20 rounded-2xl flex items-center justify-center text-green-400 ring-1 ring-green-400/20">
                        <span className="material-symbols-outlined text-5xl">verified_user</span>
                    </div>
                </div>
                <h3 className="text-white font-bold text-xl text-center mb-2">Sua conta está segura</h3>
                <p className="text-green-100/70 text-sm text-center mb-6 leading-relaxed">
                    Seguimos rigorosos padrões de segurança e conformidade para proteger os dados do seu restaurante.
                </p>
                <div className="grid grid-cols-2 gap-3">
                    {[
                        { icon: 'policy', label: 'LGPD', sub: 'Conformidade Total' },
                        { icon: 'lock', label: 'SSL 256-bit', sub: 'Criptografia Ponta a Ponta' },
                        { icon: 'gpp_good', label: 'Verificado', sub: 'Dados Protegidos' },
                        { icon: 'security', label: 'Seguro', sub: 'ISO 27001' },
                    ].map(({ icon, label, sub }) => (
                        <div key={icon} className="flex flex-col items-center p-4 bg-white/5 rounded-xl border border-white/10 text-center">
                            <span className="material-symbols-outlined text-2xl text-[#e9463c] mb-2">{icon}</span>
                            <h4 className="font-bold text-white text-xs uppercase tracking-wide">{label}</h4>
                            <p className="text-[10px] text-green-100/60 mt-1">{sub}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// Tempo na tela de sucesso antes de abrir o painel sozinho
const SEGUNDOS_ATE_PAINEL = 4;

function StepSuccess() {
    const router = useRouter();
    const [restante, setRestante] = useState(SEGUNDOS_ATE_PAINEL);

    // Vai direto para o painel depois de alguns segundos (sem passo extra)
    useEffect(() => {
        const ir = setTimeout(() => router.push('/admin/dashboard'), SEGUNDOS_ATE_PAINEL * 1000);
        const tick = setInterval(() => setRestante((r) => Math.max(0, r - 1)), 1000);
        return () => { clearTimeout(ir); clearInterval(tick); };
    }, [router]);

    return (
        <div className="flex-grow flex items-center justify-center py-12 relative overflow-hidden">
            <div className="absolute top-1/4 left-10 w-64 h-64 bg-[#e9463c]/10 rounded-full blur-3xl opacity-60 pointer-events-none -z-10"></div>
            <div className="absolute bottom-1/4 right-10 w-72 h-72 bg-orange-200/20 rounded-full blur-3xl opacity-60 pointer-events-none -z-10"></div>

            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className="max-w-[640px] w-full mx-auto">
                <div className="bg-white rounded-2xl shadow-xl p-8 md:p-12 text-center border border-slate-100 relative overflow-hidden">
                    {/* Top Decorative Line */}
                    <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-orange-300 via-[#e9463c] to-orange-300"></div>

                    {/* Celebratory Icon */}
                    <div className="mb-8 flex justify-center">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center relative">
                            <span className="material-symbols-outlined text-green-600 text-5xl">check_circle</span>
                            <div className="absolute inset-0 border-4 border-green-50 rounded-full scale-110"></div>
                        </div>
                    </div>

                    {/* Text Content */}
                    <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4 tracking-tight">
                        Tudo pronto!
                        <br />
                        <span className="text-xl md:text-2xl font-semibold text-slate-600 block mt-2">Sua conta foi configurada com sucesso</span>
                    </h1>
                    <p className="text-slate-500 text-base md:text-lg mb-8 max-w-lg mx-auto leading-relaxed">
                        Bem-vindo ao DINE. Agora você já pode começar a usar o painel e revolucionar sua operação.
                    </p>

                    {/* Abre o painel sozinho; barra mostra o tempo */}
                    <div className="max-w-xs mx-auto">
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <motion.div
                                initial={{ width: '0%' }}
                                animate={{ width: '100%' }}
                                transition={{ duration: SEGUNDOS_ATE_PAINEL, ease: 'linear' }}
                                className="h-full bg-[#e9463c]"
                            />
                        </div>
                        <p className="mt-3 text-sm text-slate-500" aria-live="polite">
                            Abrindo seu painel{restante > 0 ? ` em ${restante}s` : '…'}
                        </p>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

// ─── Página Principal ─────────────────────────────────────────────────────────
export default function BoasVindasPage() {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(1);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [formData, setFormData] = useState<FormData>(INITIAL_FORM);
    const [user, setUser] = useState<any>(null);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            router.replace('/auth/login');
            return;
        }

        const fetchUser = async () => {
            try {
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
                const baseUrl = apiUrl.replace(/\/api\/?$/, '');

                const response = await fetch(`${baseUrl}/api/auth/me`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (response.ok) {
                    const data = await response.json();
                    setUser(data);

                    const est = data.workspaces?.[0]?.estabelecimento || data.estabelecimento || {};
                    let cfg: any = {};
                    try {
                        cfg = typeof est.configuracoes === 'string' ? JSON.parse(est.configuracoes) : (est.configuracoes || {});
                    } catch (e) {
                        cfg = {};
                    }
                    
                    // Compatibilidade com dados antigos: se ainda não existe
                    // `redesSociais`, migra o campo legado `instagram` (dedicado)
                    // pra dentro da lista genérica de redes.
                    const redesSociais: RedeSocial[] = Array.isArray(cfg.redesSociais)
                        ? cfg.redesSociais
                        : (cfg.instagram ? [{ rede: 'instagram', valor: cfg.instagram }] : []);

                    setFormData(prev => ({
                        ...prev,
                        nomeGestor: data.nome || '',
                        emailGestor: data.email || '',
                        nomeFantasia: cfg.nomeFantasia || est.nome || '',
                        razaoSocial: cfg.razaoSocial || '',
                        cnpj: est.cnpj || '',
                        cep: est.cep || '',
                        cidade: est.cidade || '',
                        estado: est.estado || 'SP',
                        telefoneComercial: est.telefone || '',
                        logradouro: cfg.logradouro || '',
                        numero: cfg.numero || '',
                        bairro: cfg.bairro || '',
                        complemento: cfg.complemento || '',
                        redesSociais,
                        tipoNegocio: cfg.tipoNegocio || '',
                        aceitaConsumoLocal: cfg.aceitaConsumoLocal ?? (est.operaLocal || est.operaHospedado || false),
                        aceitaDelivery: cfg.aceitaDelivery ?? (est.operaDelivery || false),
                        aceitaRetirada: cfg.aceitaRetirada ?? true,
                        operaHospedado: est.operaHospedado ?? false,
                        raioEntrega: cfg.raioEntrega || '5',
                        tempoMedioEntrega: cfg.tempoMedioEntrega || '45',
                        horarioSegSex: cfg.horarioSegSex || '10:00 - 23:00',
                        horarioSabDom: cfg.horarioSabDom || '11:00 - 00:00',
                        horarioFeriado: cfg.horarios?.feriado ? `${cfg.horarios.feriado.abre} - ${cfg.horarios.feriado.fecha}` : '',
                    }));
                } else {
                    localStorage.removeItem('token');
                    router.replace('/auth/login');
                }
            } catch (error) {
                console.error('Error fetching user:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchUser();
    }, [router]);

    const updateField = (field: keyof FormData, value: string | boolean | RedeSocial[]) =>
        setFormData((prev) => ({ ...prev, [field]: value }));

    const goNext = () => setCurrentStep((s) => Math.min(s + 1, 4));
    const goBack = () => setCurrentStep((s) => Math.max(s - 1, 1));

    const handleFinish = async () => {
        setIsSaving(true);
        try {
            const token = localStorage.getItem('token');
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
            const baseUrl = apiUrl.replace(/\/api\/?$/, '');

            const response = await fetch(`${baseUrl}/api/auth/me/estabelecimento`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Erro ao salvar os dados.');
            }

            const resultado = await response.json();
            if (resultado.token) {
                // O token novo já vem com cadastroCompleto:true — sem isso,
                // o gate de onboarding (middleware) continuaria mandando de
                // volta pra cá com o token antigo. Atualiza os dois lugares
                // onde o token vive (localStorage e o cookie que o
                // middleware lê) — a validade do cookie acompanha o `exp`
                // real do JWT, em vez de adivinhar se era "manter conectado".
                localStorage.setItem('token', resultado.token);
                try {
                    const payload = JSON.parse(atob(resultado.token.split('.')[1]));
                    const expiraEm = payload.exp ? new Date(payload.exp * 1000) : 7;
                    Cookies.set('token', resultado.token, { expires: expiraEm, sameSite: 'lax' });
                } catch {
                    Cookies.set('token', resultado.token, { expires: 7, sameSite: 'lax' });
                }
            }

            toast.success('Perfil configurado com sucesso!');
            setIsSuccess(true);
        } catch (error: any) {
            toast.error(error.message || 'Erro ao finalizar o preenchimento do perfil.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        router.push('/auth/login');
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-[#e9463c] border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    return (
        <div className="painel bg-gray-50 min-h-screen font-sans flex flex-col text-gray-900">

            {/* Header (Layout Boas-Vindas) */}
            <header className="w-full bg-[#fdfdfd] px-8 py-4 flex items-center justify-between shadow-sm border-b border-gray-100 shrink-0">
                <Image src="/logos/logo-dine-horizontal.svg" alt="DINE Gestão Gastronômica" width={130} height={34} priority />
                <div className="flex items-center gap-6">
                    {user && (
                        <div className="hidden sm:flex items-center gap-3">
                            <div className="text-right">
                                <p className="text-sm font-bold text-gray-900">{user.estabelecimento?.nome || 'Meu Negócio'}</p>
                                <p className="text-xs text-gray-500">{user.nome}</p>
                            </div>
                            <div className="w-9 h-9 rounded-full bg-[#e9463c]/10 text-[#e9463c] font-bold flex items-center justify-center text-sm border border-[#e9463c]/20">
                                {user.nome?.charAt(0).toUpperCase() || 'U'}
                            </div>
                        </div>
                    )}
                    <div className="h-6 w-px bg-gray-200 hidden sm:block"></div>
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 text-sm font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 px-4 py-2 rounded-lg transition-colors"
                    >
                        <span className="material-symbols-outlined text-sm">logout</span>
                        Sair
                    </button>
                </div>
            </header>

            {/* Content Forms or Success */}
            <main className="max-w-[1100px] mx-auto w-full px-6 lg:px-10 py-10 flex-grow">
                {isSuccess ? (
                    <StepSuccess />
                ) : (
                    <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-start">
                        <StepNavigation steps={TABS} currentStep={currentStep} />

                        <div className="flex-1 w-full min-w-0 bg-white rounded-2xl shadow-md border border-gray-100 p-6 md:p-10 flex flex-col min-h-[520px] overflow-hidden">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={currentStep}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={{ duration: 0.15, ease: EASE_OUT }}
                                    className="flex flex-col flex-grow"
                                >
                                    {currentStep === 1 && <Step1 data={formData} onChange={updateField} onNext={goNext} />}
                                    {currentStep === 2 && <Step2 data={formData} onChange={updateField} onNext={goNext} onBack={goBack} />}
                                    {currentStep === 3 && (
                                        <Step4 data={formData} onChange={updateField} onNext={goNext} onBack={goBack} />
                                    )}
                                    {currentStep === 4 && (
                                        <Step5 data={formData} onChange={updateField} onNext={handleFinish} onBack={goBack} isLoading={isSaving} />
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                )}

                <p className="text-xs text-gray-400 text-center mt-8">
                    © {new Date().getFullYear()} DINE Gestão Gastronômica. Todos os direitos reservados.
                </p>
            </main>

        </div>
    );
}

