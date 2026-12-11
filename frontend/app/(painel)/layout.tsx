'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import toast from 'react-hot-toast';
import PainelSidebar from '@/components/PainelSidebar';
import Header from '@/components/Header';
import { funcaoDoUsuario, funcaoSalva, podeAcessar, telaInicial, ehEquipe } from '@/lib/acesso';
import type { UserRole } from '@/types/auth';
import { featureForPath, fetchFeatureFlags, DEFAULT_FEATURES, FEATURE_LABELS, type FeatureKey } from '@/lib/features';

export default function PainelLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const router = useRouter();
    const pathname = usePathname();
    const [features, setFeatures] = useState<Record<FeatureKey, boolean>>(DEFAULT_FEATURES);
    const [featuresCarregadas, setFeaturesCarregadas] = useState(false);
    const [userName, setUserName] = useState('Gestor');
    const [nomeCompleto, setNomeCompleto] = useState('');
    const [userRole, setUserRole] = useState('Painel');
    const [needsConfig, setNeedsConfig] = useState(false);
    const [isDeliveryOnly, setIsDeliveryOnly] = useState(false);
    const [estabelecimentoId, setEstabelecimentoId] = useState<string | undefined>(undefined);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [slug, setSlug] = useState<string | undefined>(undefined);
    const [lojaCfg, setLojaCfg] = useState<Record<string, unknown> | null>(null);
    const [pausandoLoja, setPausandoLoja] = useState(false);
    const [funcao, setFuncao] = useState<UserRole | undefined>(undefined);
    // Só mostra a tela depois de saber quem está logado
    const [funcaoLida, setFuncaoLida] = useState(false);

    useEffect(() => {
        setFuncao(funcaoSalva());
        setFuncaoLida(true);
    }, []);

    const permitido = podeAcessar(funcao, pathname);
    const equipe = ehEquipe(funcao);

    // Equipe que abrir uma tela de outra função volta para a própria
    useEffect(() => {
        if (funcaoLida && !permitido) router.replace(telaInicial(funcao));
    }, [funcaoLida, permitido, funcao, router]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            router.replace('/auth/login');
            return;
        }

        fetchFeatureFlags(token)
            .then(setFeatures)
            .finally(() => setFeaturesCarregadas(true));

        const fetchUser = async () => {
            try {
                const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
                const baseUrl = apiUrl.replace(/\/api\/?$/, '');

                const response = await fetch(`${baseUrl}/api/auth/me`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    const funcaoAtual = funcaoDoUsuario(data);
                    if (funcaoAtual) setFuncao(funcaoAtual);
                    if (data.nome) {
                        // Pega o primeiro nome
                        setUserName(data.nome.split(' ')[0]);
                        setNomeCompleto(data.nome);
                    }
                    // ── Verificação completa: todos os campos obrigatórios do formulário ──
                    // Os dados podem vir das colunas diretas do banco OU do JSON `configuracoes`
                    // (salvo via endpoint /api/auth/me/estabelecimento)
                    const est = data.workspaces?.[0]?.estabelecimento;
                    if (est?.id) setEstabelecimentoId(est.id);
                    if (est?.slug) setSlug(est.slug);
                    let cfg: any = {};
                    try {
                        cfg = typeof est?.configuracoes === 'string' ? JSON.parse(est.configuracoes) : (est?.configuracoes || {});
                    } catch (e) {
                        cfg = {};
                    }
                    setLojaCfg(cfg);

                    const aceitaDelivery = cfg.aceitaDelivery ?? (est?.operaDelivery || false);
                    const aceitaConsumoLocal = cfg.aceitaConsumoLocal ?? (est?.operaLocal || est?.operaHospedado || false);
                    
                    if (aceitaDelivery && !aceitaConsumoLocal) {
                        setIsDeliveryOnly(true);
                    }

                    // Exibe nome do estabelecimento (nomeFantasia em configuracoes ou nome no banco)
                    const nomeExibicao = cfg.nomeFantasia || est?.nome || '';
                    if (nomeExibicao) setUserRole(nomeExibicao);

                    // ── Campos obrigatórios (espelham os campos required do formulário) ──
                    const str = (v: any) => !!(v && String(v).trim() !== '');

                    // Dados do Negócio
                    const temNomeFantasia = str(cfg.nomeFantasia) || str(est?.nome);
                    // Retirado temCnpj da checagem obrigatória pois o form não tem required

                    // Endereço e Contato
                    const temCep = str(est?.cep) || str(cfg.cep);
                    const temLogradouro = str(cfg.logradouro);
                    const temNumero = str(cfg.numero);
                    const temBairro = str(cfg.bairro);
                    const temCidade = str(est?.cidade) || str(cfg.cidade);
                    const temEstado = str(est?.estado) || str(cfg.estado);
                    const temTelefone = str(est?.telefone) || str(cfg.telefoneComercial) || str(cfg.telefone);

                    const isFullyConfigured =
                        temNomeFantasia &&
                        temCep &&
                        temLogradouro &&
                        temNumero &&
                        temBairro &&
                        temCidade &&
                        temEstado &&
                        temTelefone;

                    setNeedsConfig(!isFullyConfigured);
                }
            } catch (error) {
                console.error('Erro ao buscar dados do usuário no header do painel:', error);
            }
        };

        fetchUser();
        // Configurações salvas em outra tela do painel: relê sem recarregar
        window.addEventListener('dine:estabelecimento-atualizado', fetchUser);
        return () => window.removeEventListener('dine:estabelecimento-atualizado', fetchUser);
    }, [router]);

    // Bloqueia navegação direta (URL, favorito, link antigo) pra uma rota de
    // feature desativada — some do menu não é suficiente, quem digitar a
    // URL também precisa ser barrado.
    const avisoMostradoRef = useRef<string | null>(null);
    useEffect(() => {
        if (!featuresCarregadas) return;
        const feature = featureForPath(pathname);
        if (feature && !features[feature] && avisoMostradoRef.current !== pathname) {
            avisoMostradoRef.current = pathname;
            toast.error(`${FEATURE_LABELS[feature]} está desativado nesta conta.`);
            router.replace('/admin/dashboard');
        }
    }, [pathname, features, featuresCarregadas, router]);

    const togglePausaLoja = async () => {
        if (!lojaCfg) return;
        const novoValor = !(lojaCfg.pausaManual === true);
        setPausandoLoja(true);
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
            const baseUrl = apiUrl.replace(/\/api\/?$/, '');
            const token = localStorage.getItem('token');
            const res = await fetch(`${baseUrl}/api/auth/me/estabelecimento`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ pausaManual: novoValor }),
            });
            if (!res.ok) throw new Error();
            setLojaCfg(prev => ({ ...(prev || {}), pausaManual: novoValor }));
            toast.success(novoValor ? 'Loja pausada — não está recebendo novos pedidos' : 'Loja reaberta para novos pedidos');
        } catch (error) {
            console.error('Erro ao atualizar status da loja:', error);
            toast.error('Erro ao atualizar status da loja');
        } finally {
            setPausandoLoja(false);
        }
    };

    return (
        <div className="painel min-h-screen flex bg-gray-50 text-gray-900">
            <PainelSidebar
                isDeliveryOnly={isDeliveryOnly}
                mobileOpen={mobileMenuOpen}
                onMobileClose={() => setMobileMenuOpen(false)}
                features={features}
                funcao={funcao}
            />
            <div className="flex-1 flex flex-col min-w-0">
                <Header
                    userName={userName}
                    nomeCompleto={nomeCompleto}
                    userRole={userRole}
                    estabelecimentoId={estabelecimentoId}
                    onMenuClick={() => setMobileMenuOpen(true)}
                    slug={slug}
                    lojaCfg={lojaCfg}
                    pausandoLoja={pausandoLoja}
                    onTogglePausaLoja={togglePausaLoja}
                    equipe={equipe}
                    garcom={funcao === 'GARCOM'}
                />

                {needsConfig && !equipe && (
                    <div className="bg-[#e9463c]/10 border-b border-[#e9463c]/20 px-6 py-3 flex items-center justify-between gap-4 relative z-10 transition-all">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#e9463c]/20 flex items-center justify-center shrink-0">
                                <span className="material-symbols-outlined text-[#e9463c] text-sm">warning</span>
                            </div>
                            <p className="text-sm font-medium text-[#e9463c] mb-0">
                                Sua conta de estabelecimento ainda não está configurada por completo.
                            </p>
                        </div>
                        <a
                            href="/boas-vindas"
                            className="shrink-0 bg-[#e9463c] hover:bg-[#d42e24] text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors"
                        >
                            Completar Perfil
                        </a>
                    </div>
                )}

                <main className="flex-1 overflow-auto p-6">
                    {funcaoLida && permitido ? children : null}
                </main>
            </div>
        </div>
    );
}
