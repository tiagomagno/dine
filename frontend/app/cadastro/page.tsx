'use client';

import { useState, useEffect, Suspense } from 'react';
import { toast } from 'react-hot-toast';
import { Loader2, Eye, EyeOff } from 'lucide-react';
import { WarningCircle } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Cookies from 'js-cookie';
import TermosModal from '@/components/TermosModal';

const apiBaseUrl = () => (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333').replace(/\/api\/?$/, '');

function IconeGoogle() {
    return (
        <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.92l-3.88-3c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.1C3.24 21.3 7.28 24 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.27a7.2 7.2 0 0 1 0-4.54v-3.1H1.26a12 12 0 0 0 0 10.74z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.28 0 3.24 2.7 1.26 6.63l4.01 3.1C6.22 6.87 8.87 4.75 12 4.75z" />
        </svg>
    );
}

function IconeMicrosoft() {
    return (
        <svg className="w-5 h-5" viewBox="0 0 23 23">
            <rect x="1" y="1" width="10" height="10" fill="#F25022" />
            <rect x="12" y="1" width="10" height="10" fill="#7FBA00" />
            <rect x="1" y="12" width="10" height="10" fill="#00A4EF" />
            <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
        </svg>
    );
}

function CadastroContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const leadToken = searchParams.get('leadToken');

    const [nomefantasia, setNomefantasia] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [operaLocal, setOperaLocal] = useState(true);
    const [operaHospedado, setOperaHospedado] = useState(false);
    const [operaDelivery, setOperaDelivery] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isFetchingLead, setIsFetchingLead] = useState(false);
    const [termosAbertos, setTermosAbertos] = useState(false);
    const [erro, setErro] = useState('');

    // Auto-preenchimento via Lead Token
    useEffect(() => {
        if (leadToken) {
            const fetchLead = async () => {
                setIsFetchingLead(true);
                try {
                    const baseUrl = apiBaseUrl();
                    const res = await fetch(`${baseUrl}/api/auth/pre-cadastro/${leadToken}`);
                    if (res.ok) {
                        const data = await res.json();
                        if (data.lead) {
                            if (data.lead.nomeEstabelecimento) setNomefantasia(data.lead.nomeEstabelecimento);
                            if (data.lead.email) setEmail(data.lead.email);
                        }
                    }
                } catch (e) {
                    console.error('Erro ao buscar lead:', e);
                } finally {
                    setIsFetchingLead(false);
                }
            };
            fetchLead();
        }
    }, [leadToken]);

    const handleOAuth = (provider: 'google' | 'microsoft') => {
        window.location.href = `${apiBaseUrl()}/api/auth/oauth/${provider}?action=signup`;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErro('');

        if (!nomefantasia.trim() || !email.trim() || !senha.trim()) {
            setErro('Por favor, preencha todos os campos obrigatórios');
            return;
        }

        setIsLoading(true);

        const baseUrl = apiBaseUrl();

        try {
            const payload = {
                estabelecimento: {
                    nome: nomefantasia,
                    email: email,
                    operaLocal,
                    operaHospedado,
                    operaDelivery
                },
                gestor: {
                    nome: nomefantasia,
                    email: email,
                    senha: senha
                },
                leadToken: leadToken || undefined
            };

            const response = await fetch(`${baseUrl}/api/auth/onboarding`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                const errMsg = typeof data.error === 'string'
                    ? data.error
                    : data.error?.message || data.message || 'Erro ao criar conta.';
                throw new Error(errMsg);
            }

            const data = await response.json();
            if (data.token) {
                localStorage.setItem('token', data.token);
                // Mesmo motivo do login: o middleware precisa do token num
                // cookie pra decidir o gate de onboarding assim que o
                // usuário cair no wizard.
                Cookies.set('token', data.token, { expires: 7, sameSite: 'lax' });
            }

            toast.success('Conta criada com sucesso!');
            setIsSuccess(true);
        } catch (error: any) {
            const rawMsg = error?.message || 'Erro ao realizar cadastro';
            if (rawMsg.includes('fetch') || error?.name === 'TypeError') {
                setErro('Não foi possível conectar ao servidor.');
            } else {
                setErro(rawMsg);
            }
        } finally {
            setIsLoading(false);
        }
    };

    // Auto-redirect após sucesso
    useEffect(() => {
        if (isSuccess) {
            const timer = setTimeout(() => {
                router.push('/boas-vindas');
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [isSuccess, router]);

    const successModal = isSuccess ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-white rounded-2xl shadow-2xl p-10 max-w-md w-full mx-4 text-center animate-in zoom-in-95 duration-300">
                {/* Success Icon */}
                <div className="mx-auto mb-6 w-20 h-20 rounded-full bg-green-50 flex items-center justify-center relative">
                    <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
                        <span className="material-symbols-outlined text-green-600 text-3xl" style={{"fontVariationSettings":"'FILL' 1"}}>check_circle</span>
                    </div>
                </div>

                <h2 className="text-2xl font-display font-extrabold text-neutral-900 tracking-tight mb-2">
                    Tudo pronto!
                </h2>
                <p className="text-neutral-600 text-sm leading-relaxed mb-8">
                    Sua conta foi criada com sucesso. Vamos configurar seu estabelecimento.
                </p>

                <button
                    onClick={() => router.push('/boas-vindas')}
                    className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 rounded-xl active:scale-95 transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg text-sm"
                >
                    Configurar meu Estabelecimento
                    <span className="material-symbols-outlined text-lg">arrow_forward</span>
                </button>

                <p className="text-neutral-400 text-xs mt-4">Redirecionando automaticamente em instantes...</p>
            </div>
        </div>
    ) : null;


    return (
        <main className="relative min-h-screen flex flex-col md:flex-row font-sans bg-white">
            {successModal}
            <section className="w-full md:w-1/2 flex flex-col justify-center px-8 md:px-16 lg:px-24 pt-12 pb-28 bg-white relative overflow-hidden">
                {/* Subtle Background Glow */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/5 rounded-full blur-[100px]"></div>

                <div className="relative z-10 max-w-md w-full mx-auto">
                    {/* Logo */}
                    <div className="mb-10">
                        <Image src="/logos/logo-dine-horizontal.svg" alt="DINE" width={110} height={30} priority className="opacity-90" />
                    </div>

                    <div className="mb-8">
                        <h2 className="text-3xl font-display font-extrabold tracking-tight text-neutral-900 mb-2">
                            Criar Conta
                        </h2>
                        <p className="text-sm text-neutral-600 leading-relaxed">
                            Cadastre-se e ganhe 15 dias de teste grátis.
                        </p>
                    </div>

                    {erro && (
                        <div className="mb-6 p-4 rounded-xl bg-white border border-red-400 flex items-start gap-3">
                            <WarningCircle size={20} weight="bold" className="text-neutral-800 flex-shrink-0 mt-0.5" />
                            <p className="text-neutral-800 text-sm font-medium leading-relaxed">{erro}</p>
                        </div>
                    )}

                    {isFetchingLead && (
                        <div className="mb-6 p-4 rounded-xl bg-primary/10 border border-primary/20 flex items-center gap-3">
                            <Loader2 className="h-5 w-5 text-primary animate-spin"/>
                            <p className="text-primary text-sm font-medium">
                                Sincronizando seus dados...
                            </p>
                        </div>
                    )}

                    <form className="space-y-6" onSubmit={handleSubmit}>
                        {/* Fields */}
                        <div className="space-y-5">
                            <div>
                                <label className="block text-xs font-medium text-neutral-600 mb-2 px-1" htmlFor="establishment">Nome completo</label>
                                <input
                                    className="w-full bg-neutral-50 focus:bg-white border border-neutral-200 focus:border-primary focus:ring-1 focus:ring-primary rounded-full px-5 py-3.5 text-neutral-900 placeholder:text-neutral-400 transition-all outline-none text-sm"
                                    id="establishment"
                                    placeholder="Ex: Amélie Laurent"
                                    type="text"
                                    required
                                    value={nomefantasia}
                                    onChange={(e) => setNomefantasia(e.target.value)}
                                    disabled={isLoading}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-neutral-600 mb-2 px-1" htmlFor="email">Email</label>
                                <input
                                    className="w-full bg-neutral-50 focus:bg-white border border-neutral-200 focus:border-primary focus:ring-1 focus:ring-primary rounded-full px-5 py-3.5 text-neutral-900 placeholder:text-neutral-400 transition-all outline-none text-sm"
                                    id="email"
                                    placeholder="amelielaurent7622@gmail.com"
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    disabled={isLoading}
                                    autoComplete="email"
                                />
                            </div>
                            
                            <div>
                                <label className="block text-xs font-medium text-neutral-600 mb-2 px-1" htmlFor="password">Senha</label>
                                <div className="relative">
                                    <input
                                        className="w-full bg-neutral-50 focus:bg-white border border-neutral-200 focus:border-primary focus:ring-1 focus:ring-primary rounded-full px-5 py-3.5 text-neutral-900 placeholder:text-neutral-400 transition-all outline-none pr-11 text-sm tracking-widest"
                                        id="password"
                                        placeholder="••••••••••••"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        value={senha}
                                        onChange={(e) => setSenha(e.target.value)}
                                        disabled={isLoading}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        tabIndex={-1}
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-700 transition-colors"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Submit */}
                        <div className="pt-2">
                            <button
                                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-4 rounded-full active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed text-sm shadow-md hover:shadow-lg"
                                type="submit"
                                disabled={isLoading}
                            >
                                {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Acessar Plataforma'}
                            </button>
                        </div>

                        {/* Social Login */}
                        {!leadToken && (
                            <div className="grid grid-cols-2 gap-4 pt-2">
                                <button type="button" onClick={() => handleOAuth('google')} className="flex items-center justify-center gap-2 py-3.5 px-4 bg-white rounded-full hover:bg-neutral-50 transition-all active:scale-95 border border-neutral-200 hover:border-neutral-300">
                                    <IconeGoogle />
                                    <span className="text-sm font-semibold text-neutral-700">Google</span>
                                </button>
                                <button type="button" onClick={() => handleOAuth('microsoft')} className="flex items-center justify-center gap-2 py-3.5 px-4 bg-white rounded-full hover:bg-neutral-50 transition-all active:scale-95 border border-neutral-200 hover:border-neutral-300">
                                    <IconeMicrosoft />
                                    <span className="text-sm font-semibold text-neutral-700">Microsoft</span>
                                </button>
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-6">
                            <Link href="/auth/login" className="text-xs text-neutral-600 hover:text-neutral-900 transition-colors">
                                Já possui conta? <span className="text-primary font-semibold hover:underline">Entrar</span>
                            </Link>
                            <button
                                type="button"
                                onClick={() => setTermosAbertos(true)}
                                className="text-xs text-neutral-500 hover:text-primary transition-colors underline"
                            >
                                Termos e Privacidade
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            <TermosModal isOpen={termosAbertos} onClose={() => setTermosAbertos(false)} />

            {/* Right Side: Visual Only */}
            <section className="hidden md:flex md:w-1/2 relative bg-surface-container-lowest items-center justify-center overflow-hidden">
                {/* Background Image */}
                <div className="absolute inset-0 z-0">
                    <img
                        alt="Premium Restaurant Interior"
                        className="w-full h-full object-cover opacity-40 mix-blend-luminosity"
                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuDUgjpnKW-1jG7P5bV8qFncKvy4hG93Bht0R0qZTZwf15Z8S16p6UQsneKMfn9IOumLuZBDF1b8gvwMZBEiQR5fcTQr4x1gHuDyGm1fthsQwgrPyZG8uN6Ve-hp5BLM4cl2OPHomN7fTNxTzs06NK01fy-mJDlpQIyVI2xdtJN_mOz6L5246WIL-UyzJ6GDddzzxLiDSe-dQVdHYvrtXsJCoh8N52bACaSsHRSlbXJwgwGOaOZxO6KCWJ5gfXWcpQ4wRkUHHE5a5FQH"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent opacity-90"></div>
                    <div className="absolute inset-0 bg-gradient-to-r from-background to-transparent opacity-40"></div>
                </div>

                {/* Geometric Texture */}
                <div className="absolute top-0 right-0 p-12 opacity-10">
                    <span className="material-symbols-outlined text-[200px] text-white" style={{"fontVariationSettings":"'wght' 100"}}>grid_view</span>
                </div>
            </section>

            {/* Simple Footer */}
            <footer className="absolute bottom-0 left-0 right-0 bg-transparent py-6 w-full z-20 pointer-events-none">
                <div className="max-w-7xl mx-auto px-8 flex flex-col md:flex-row justify-between items-center gap-4 pointer-events-auto">
                    <p className="text-[10px] font-label uppercase tracking-widest text-neutral-500">
                        © {new Date().getFullYear()} DINE Gestão Gastronômica. Culinary Kineticism.
                    </p>
                    <div className="flex gap-8">
                        <a className="text-[10px] font-label uppercase tracking-widest text-neutral-500 hover:text-primary transition-colors" href="#">Suporte</a>
                        <a className="text-[10px] font-label uppercase tracking-widest text-neutral-500 hover:text-primary transition-colors" href="#">Segurança</a>
                    </div>
                </div>
            </footer>
        </main>
    );
}

export default function CadastroRapidoPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-white">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
        }>
            <CadastroContent />
        </Suspense>
    );
}
