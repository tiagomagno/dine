'use client';

import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Plus, Edit, Trash2, RefreshCw, ArrowLeft, Key, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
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

    const abrirNovo = () => {
        setEditandoId(null);
        setFormData(FORM_VAZIO);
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

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            <div className="container mx-auto px-4 py-8">
                {/* Header */}
                <div className="mb-8">
                    <Link
                        href="/admin/dashboard"
                        className="inline-flex items-center text-gray-600 hover:text-gray-700 mb-4"
                    >
                        <ArrowLeft className="w-5 h-5 mr-2" />
                        Voltar ao Dashboard
                    </Link>
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-4xl font-bold text-gray-900 flex items-center gap-3">
                                <Users className="w-10 h-10 text-gray-900" />
                                Gestão de Usuários
                            </h1>
                            <p className="text-gray-600 mt-2">
                                Gerencie funcionários e permissões
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={carregarUsuarios}
                                className="bg-white px-4 py-2 rounded-lg shadow hover:shadow-md transition-shadow flex items-center gap-2"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Atualizar
                            </button>
                            <button
                                onClick={abrirNovo}
                                className="bg-green-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors flex items-center gap-2"
                            >
                                <Plus className="w-5 h-5" />
                                Novo Usuário
                            </button>
                        </div>
                    </div>
                </div>

                {/* Estatísticas */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <p className="text-gray-600 text-sm">Total de Usuários</p>
                        <p className="text-3xl font-bold text-gray-900">{usuarios.length}</p>
                    </div>
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <p className="text-gray-600 text-sm">Garçons</p>
                        <p className="text-3xl font-bold text-green-600">
                            {usuarios.filter(u => u.tipo === 'garcom').length}
                        </p>
                    </div>
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <p className="text-gray-600 text-sm">Cozinha</p>
                        <p className="text-3xl font-bold text-orange-600">
                            {usuarios.filter(u => u.tipo === 'cozinha').length}
                        </p>
                    </div>
                    <div className="bg-white rounded-xl shadow-lg p-6">
                        <p className="text-gray-600 text-sm">Bar</p>
                        <p className="text-3xl font-bold text-pink-600">
                            {usuarios.filter(u => u.tipo === 'bar').length}
                        </p>
                    </div>
                </div>

                {/* Lista de Usuários */}
                <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                    {usuarios.length === 0 ? (
                        <div className="p-12 text-center">
                            <Users className="w-14 h-14 text-gray-200 mx-auto mb-3" />
                            <p className="text-gray-400">Nenhum usuário cadastrado ainda</p>
                        </div>
                    ) : (
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                                    Nome
                                </th>
                                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                                    Contato
                                </th>
                                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                                    Tipo
                                </th>
                                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                                    Código de Acesso
                                </th>
                                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                                    Status
                                </th>
                                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">
                                    Ações
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {usuarios.map((usuario) => (
                                <tr key={usuario.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4">
                                        <span className="font-semibold text-gray-900">
                                            {usuario.nome}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-sm text-gray-700">
                                            {usuario.email && <div>{usuario.email}</div>}
                                            {usuario.telefone && <div>{usuario.telefone}</div>}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${getTipoBadge(usuario.tipo)}`}>
                                            {usuario.tipo.toUpperCase()}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <Key className="w-4 h-4 text-gray-400" />
                                            <code className="bg-gray-100 px-2 py-1 rounded text-sm font-mono">
                                                {usuario.codigoAcesso}
                                            </code>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button
                                            onClick={() => toggleAtivo(usuario)}
                                            className={`px-3 py-1 rounded-full text-sm font-medium ${usuario.ativo
                                                ? 'bg-green-100 text-green-700'
                                                : 'bg-red-100 text-red-700'
                                                }`}
                                        >
                                            {usuario.ativo ? 'Ativo' : 'Inativo'}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => abrirEdicao(usuario)}
                                                className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                title="Editar"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => deletarUsuario(usuario.id)}
                                                className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Excluir"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    )}
                </div>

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
        </div>
    );
}
