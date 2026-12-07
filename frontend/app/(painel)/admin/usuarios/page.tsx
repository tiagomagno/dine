'use client';

import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Plus, Edit, Trash2, RefreshCw, Key, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

type TipoUsuario = 'admin' | 'garcom' | 'cozinha' | 'bar' | 'entregador';

interface Usuario {
    id: string;
    nome: string;
    email?: string;
    telefone?: string;
    codigoAcesso?: string;
    tipo: TipoUsuario;
    ativo: boolean;
    ultimoAcesso?: string;
}

const FORM_VAZIO = { nome: '', email: '', telefone: '', senha: '', tipo: 'garcom' as TipoUsuario };

export default function UsuariosPage() {
    const router = useRouter();
    const [usuarios, setUsuarios] = useState<Usuario[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [editandoId, setEditandoId] = useState<string | null>(null);
    const [formData, setFormData] = useState(FORM_VAZIO);

    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
    const headers = () => ({
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    });

    useEffect(() => { carregarUsuarios(); }, []);

    const carregarUsuarios = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const res = await fetch(`${apiUrl}/api/usuarios`, { headers: headers() });
            if (res.status === 401) { router.push('/auth/login'); return; }
            if (res.ok) setUsuarios(await res.json());
        } catch (error) {
            console.error('Erro ao carregar usuários:', error);
            toast.error('Erro ao carregar usuários');
        } finally {
            setLoading(false);
        }
    };

    const abrirNovo = (tipo: TipoUsuario = 'garcom') => {
        setEditandoId(null);
        setFormData({ ...FORM_VAZIO, tipo });
        setShowModal(true);
    };

    const abrirEdicao = (usuario: Usuario) => {
        setEditandoId(usuario.id);
        setFormData({ nome: usuario.nome, email: usuario.email || '', telefone: usuario.telefone || '', senha: '', tipo: usuario.tipo });
        setShowModal(true);
    };

    const salvar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nome.trim()) { toast.error('Nome é obrigatório'); return; }
        setSalvando(true);
        try {
            const payload = {
                nome: formData.nome.trim(),
                email: formData.email || undefined,
                telefone: formData.telefone || undefined,
                senha: formData.senha || undefined,
                tipo: formData.tipo,
            };
            const url = editandoId ? `${apiUrl}/api/usuarios/${editandoId}` : `${apiUrl}/api/usuarios`;
            const res = await fetch(url, {
                method: editandoId ? 'PUT' : 'POST',
                headers: headers(),
                body: JSON.stringify(payload),
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.error?.message || err.error || 'Erro'); }
            const salvo = await res.json();
            if (editandoId) {
                setUsuarios(prev => prev.map(u => u.id === editandoId ? salvo : u));
                toast.success('Usuário atualizado!');
            } else {
                setUsuarios(prev => [salvo, ...prev]);
                toast.success(`Usuário criado! Código de acesso: ${salvo.codigoAcesso}`);
            }
            setShowModal(false);
            setFormData(FORM_VAZIO);
            setEditandoId(null);
        } catch (e: any) {
            toast.error(e.message || 'Erro ao salvar usuário');
        } finally {
            setSalvando(false);
        }
    };

    const toggleAtivo = async (usuario: Usuario) => {
        const res = await fetch(`${apiUrl}/api/usuarios/${usuario.id}`, {
            method: 'PUT', headers: headers(), body: JSON.stringify({ ativo: !usuario.ativo }),
        });
        if (res.ok) {
            const atualizado = await res.json();
            setUsuarios(prev => prev.map(u => u.id === usuario.id ? atualizado : u));
            toast.success('Status atualizado!');
        } else {
            toast.error('Erro ao atualizar status');
        }
    };

    const deletarUsuario = async (usuarioId: string) => {
        if (!confirm('Deseja realmente excluir este usuário?')) return;
        try {
            const res = await fetch(`${apiUrl}/api/usuarios/${usuarioId}`, { method: 'DELETE', headers: headers() });
            if (res.status === 204) {
                setUsuarios(prev => prev.filter(u => u.id !== usuarioId));
                toast.success('Usuário excluído!');
            } else {
                const err = await res.json();
                // Usuário com histórico é desativado em vez de excluído — refletir isso na lista
                await carregarUsuarios();
                toast.error(err.error?.message || err.error || 'Não foi possível excluir');
            }
        } catch {
            toast.error('Erro ao excluir usuário');
        }
    };

    const getTipoBadge = (tipo: string) => {
        const badges: Record<string, string> = {
            admin: 'bg-purple-100 text-purple-700',
            garcom: 'bg-green-100 text-green-700',
            cozinha: 'bg-orange-100 text-orange-700',
            bar: 'bg-pink-100 text-pink-700',
            entregador: 'bg-blue-100 text-blue-700',
        };
        return badges[tipo] || 'bg-gray-100 text-gray-700';
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
                <div className="text-center">
                    <LoadingSpinner size="lg" label="Carregando..." />
                </div>
            </div>
        );
    }

    // Equipe organizada por função: cada uma pode ter vários colaboradores,
    // cada um com o próprio código de acesso (histórico por pessoa)
    const FUNCOES: Array<{ tipo: TipoUsuario; titulo: string; desc: string }> = [
        { tipo: 'garcom', titulo: 'Garçons', desc: 'Atendem as mesas e lançam pedidos' },
        { tipo: 'cozinha', titulo: 'Cozinha', desc: 'Veem e preparam os pedidos da cozinha' },
        { tipo: 'bar', titulo: 'Bar', desc: 'Veem e preparam bebidas e drinks' },
        { tipo: 'entregador', titulo: 'Entregadores', desc: 'Entregas do delivery' },
        { tipo: 'admin', titulo: 'Administradores', desc: 'Acesso completo ao painel' },
    ];

    return (
        <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Usuários</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Sua equipe por função. Cada colaborador tem o próprio código de acesso.</p>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={carregarUsuarios} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium">
                            <RefreshCw className="w-4 h-4" /> Atualizar
                        </button>
                        <button onClick={() => abrirNovo()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e9463c] text-white text-sm font-semibold hover:bg-[#d42e24]">
                            <Plus className="w-4 h-4" /> Novo colaborador
                        </button>
                    </div>
                </div>

                {FUNCOES.map(({ tipo, titulo, desc }) => {
                    const grupo = usuarios.filter(u => u.tipo === tipo);
                    if (grupo.length === 0 && (tipo === 'entregador' || tipo === 'admin')) return null;
                    return (
                        <section key={tipo} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
                                <div>
                                    <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                                        {titulo}
                                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${getTipoBadge(tipo)}`}>{grupo.length}</span>
                                    </h2>
                                    <p className="text-xs text-gray-500">{desc}</p>
                                </div>
                                {tipo !== 'admin' && (
                                    <button onClick={() => abrirNovo(tipo)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                                        <Plus className="w-4 h-4" /> Adicionar
                                    </button>
                                )}
                            </div>
                            {grupo.length === 0 ? (
                                <p className="px-5 py-6 text-sm text-gray-400">Ninguém cadastrado nesta função.</p>
                            ) : (
                                <ul className="divide-y divide-gray-100">
                                    {grupo.map(usuario => (
                                        <li key={usuario.id} className="grid grid-cols-1 md:grid-cols-[1.4fr_1.2fr_1fr_0.6fr_auto] gap-2 md:gap-4 px-5 py-3 md:items-center">
                                            <div className="min-w-0">
                                                <p className="font-semibold text-gray-900 truncate">{usuario.nome}</p>
                                                {usuario.ultimoAcesso && <p className="text-xs text-gray-400">Último acesso {new Date(usuario.ultimoAcesso).toLocaleDateString('pt-BR')}</p>}
                                            </div>
                                            <div className="text-sm text-gray-600 min-w-0">
                                                {usuario.email && <p className="truncate">{usuario.email}</p>}
                                                {usuario.telefone && <p>{usuario.telefone}</p>}
                                                {!usuario.email && !usuario.telefone && <span className="text-gray-400">—</span>}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {usuario.codigoAcesso ? (
                                                    <>
                                                        <Key className="w-4 h-4 text-gray-400" />
                                                        <code className="bg-gray-100 px-2 py-1 rounded text-sm font-mono text-gray-800">{usuario.codigoAcesso}</code>
                                                    </>
                                                ) : <span className="text-sm text-gray-400">Login com e-mail</span>}
                                            </div>
                                            <button
                                                onClick={() => toggleAtivo(usuario)}
                                                className={`justify-self-start px-3 py-1 rounded-full text-xs font-semibold ${usuario.ativo ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                                                title={usuario.ativo ? 'Clique para desativar' : 'Clique para ativar'}
                                            >
                                                {usuario.ativo ? 'Ativo' : 'Inativo'}
                                            </button>
                                            <div className="flex items-center gap-1 md:justify-end">
                                                <button onClick={() => abrirEdicao(usuario)} className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg" title="Editar"><Edit className="w-4 h-4" /></button>
                                                {tipo !== 'admin' && (
                                                    <button onClick={() => deletarUsuario(usuario.id)} className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg" title="Excluir"><Trash2 className="w-4 h-4" /></button>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    );
                })}

                {/* Modal de Novo/Editar Usuário */}
                {showModal && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
                        <div className="bg-white rounded-2xl max-w-md w-full p-6">
                            <h2 className="text-2xl font-bold text-gray-900 mb-6">
                                {editandoId ? 'Editar Usuário' : 'Novo Usuário'}
                            </h2>

                            <form onSubmit={salvar} className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Nome Completo *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.nome}
                                        onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                        placeholder="Ex: João Silva"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Tipo de Usuário *
                                    </label>
                                    <select
                                        required
                                        value={formData.tipo}
                                        onChange={(e) => setFormData({ ...formData, tipo: e.target.value as TipoUsuario })}
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                    >
                                        <option value="garcom">Garçom</option>
                                        <option value="cozinha">Cozinha</option>
                                        <option value="bar">Bar</option>
                                        <option value="entregador">Entregador</option>
                                        <option value="admin">Administrador</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Email
                                    </label>
                                    <input
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                        placeholder="email@exemplo.com"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Telefone
                                    </label>
                                    <input
                                        type="tel"
                                        value={formData.telefone}
                                        onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                        placeholder="(11) 99999-9999"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Senha (opcional)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={formData.senha}
                                            onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                                            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent pr-12"
                                            placeholder={editandoId ? 'Deixe em branco para manter a atual' : 'Senha para login com email'}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">
                                        {editandoId ? 'Preencha só se quiser trocar a senha' : 'Um código de acesso será gerado automaticamente'}
                                    </p>
                                </div>

                                <div className="flex gap-3 mt-6">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowModal(false);
                                            setEditandoId(null);
                                            setFormData(FORM_VAZIO);
                                        }}
                                        className="flex-1 bg-gray-100 text-gray-700 px-6 py-3 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={salvando}
                                        className="flex-1 bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 transition-colors disabled:opacity-60"
                                    >
                                        {salvando ? 'Salvando...' : editandoId ? 'Salvar Alterações' : 'Criar Usuário'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
        </div>
    );
}
