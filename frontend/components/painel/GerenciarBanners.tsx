'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Image as ImageIcon, Calendar, X, Loader2, ArrowUp, ArrowDown, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface Banner {
    id: string;
    imagemUrl: string;
    titulo?: string;
    subtitulo?: string;
    cupomCodigo?: string;
    linkUrl?: string;
    ordem: number;
    ativo: boolean;
    dataInicio?: string;
    dataFim?: string;
}

const FORM_VAZIO = {
    imagemUrl: '', titulo: '', subtitulo: '', cupomCodigo: '', linkUrl: '', dataInicio: '', dataFim: '',
};

/** Campos do formulário: texto escuro e fundo branco (antes ficavam cinza, ilegíveis) */
const CAMPO = 'w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none';

/** `linkUrl` de banner que abre um produto da loja */
const PREFIXO_PRODUTO = 'produto:';

/** Data ISO → valor de <input type="date"> */
const paraCampoData = (d?: string) => (d ? d.slice(0, 10) : '');

/**
 * Banners e promoções do carrossel/banner principal da loja.
 * Cada ação (criar, ativar, reordenar, excluir) é salva na hora pela API
 * de banners — independe do botão "Salvar" das configurações.
 * `embutido`: versão de seção (dentro de Configurações da loja).
 */
export function GerenciarBanners({ embutido = false, onQuantidade }: {
    embutido?: boolean;
    /** Avisa quantos banners existem (a Identidade usa para o "texto no banner") */
    onQuantidade?: (n: number) => void;
}) {
    const router = useRouter();
    const [banners, setBanners] = useState<Banner[]>([]);
    const [cupons, setCupons] = useState<{ id: string; codigo: string }[]>([]);
    const [produtos, setProdutos] = useState<{ id: string; nome: string }[]>([]);
    const [editandoId, setEditandoId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [enviandoImagem, setEnviandoImagem] = useState(false);
    const [form, setForm] = useState(FORM_VAZIO);

    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
    const headers = () => ({
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    });

    useEffect(() => { carregar(); }, []);
    useEffect(() => { onQuantidade?.(banners.length); }, [banners.length, onQuantidade]);

    const carregar = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const [resBanners, resCupons, resProdutos] = await Promise.all([
                fetch(`${apiUrl}/api/banners`, { headers: headers() }),
                // Cupons só existem com o módulo Relacionamento ligado (senão 403)
                fetch(`${apiUrl}/api/cupons`, { headers: headers() }),
                fetch(`${apiUrl}/api/produtos`, { headers: headers() }),
            ]);
            if (resBanners.status === 401) { router.push('/auth/login'); return; }
            if (resBanners.ok) setBanners(await resBanners.json());
            if (resCupons.ok) setCupons(await resCupons.json());
            if (resProdutos.ok) {
                const dados = await resProdutos.json();
                const lista = Array.isArray(dados) ? dados : dados.produtos || [];
                setProdutos(lista.map((p: any) => ({ id: p.id, nome: p.nome })));
            }
        } catch { toast.error('Erro ao carregar banners'); }
        finally { setLoading(false); }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setEnviandoImagem(true);
        try {
            const formDataUpload = new FormData();
            formDataUpload.append('file', file);
            const res = await fetch(`${apiUrl}/api/upload/image`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
                body: formDataUpload,
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Falha no upload'); }
            const data = await res.json();
            setForm(p => ({ ...p, imagemUrl: data.url }));
            toast.success('Imagem enviada!');
        } catch (e: any) { toast.error(e.message || 'Erro ao enviar imagem'); }
        finally { setEnviandoImagem(false); e.target.value = ''; }
    };

    const salvar = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.imagemUrl) { toast.error('Envie uma imagem para o banner'); return; }
        setSalvando(true);
        try {
            const payload = {
                imagemUrl: form.imagemUrl,
                titulo: form.titulo || undefined,
                subtitulo: form.subtitulo || undefined,
                cupomCodigo: form.cupomCodigo || undefined,
                linkUrl: form.linkUrl || undefined,
                dataInicio: form.dataInicio || undefined,
                dataFim: form.dataFim || undefined,
            };
            const res = await fetch(editandoId ? `${apiUrl}/api/banners/${editandoId}` : `${apiUrl}/api/banners`, {
                method: editandoId ? 'PUT' : 'POST',
                headers: headers(),
                // na edição, vazio = limpar (null) em vez de "não mexer"
                body: JSON.stringify(editandoId
                    ? { ...payload, titulo: form.titulo, subtitulo: form.subtitulo, cupomCodigo: form.cupomCodigo, linkUrl: form.linkUrl, dataInicio: form.dataInicio || null, dataFim: form.dataFim || null }
                    : payload),
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || err.message || 'Erro'); }
            const salvoBanner = await res.json();
            setBanners(prev => editandoId ? prev.map(b => b.id === editandoId ? salvoBanner : b) : [...prev, salvoBanner]);
            fecharModal();
            toast.success(editandoId ? 'Banner atualizado!' : 'Banner criado!');
        } catch (e: any) { toast.error(e.message || 'Erro ao salvar banner'); }
        finally { setSalvando(false); }
    };

    const abrirNovo = () => { setEditandoId(null); setForm(FORM_VAZIO); setShowModal(true); };
    const abrirEdicao = (b: Banner) => {
        setEditandoId(b.id);
        setForm({
            imagemUrl: b.imagemUrl, titulo: b.titulo || '', subtitulo: b.subtitulo || '', cupomCodigo: b.cupomCodigo || '',
            linkUrl: b.linkUrl || '', dataInicio: paraCampoData(b.dataInicio), dataFim: paraCampoData(b.dataFim),
        });
        setShowModal(true);
    };
    const fecharModal = () => { setShowModal(false); setEditandoId(null); setForm(FORM_VAZIO); };

    const toggleAtivo = async (banner: Banner) => {
        const res = await fetch(`${apiUrl}/api/banners/${banner.id}`, {
            method: 'PUT', headers: headers(), body: JSON.stringify({ ativo: !banner.ativo }),
        });
        if (res.ok) {
            setBanners(prev => prev.map(b => b.id === banner.id ? { ...b, ativo: !b.ativo } : b));
            toast.success(banner.ativo ? 'Banner desativado' : 'Banner ativado');
        }
    };

    const deletar = async (id: string) => {
        if (!confirm('Remover este banner?')) return;
        const res = await fetch(`${apiUrl}/api/banners/${id}`, { method: 'DELETE', headers: headers() });
        if (res.ok) { setBanners(prev => prev.filter(b => b.id !== id)); toast.success('Banner removido'); }
    };

    const mover = async (index: number, direcao: -1 | 1) => {
        const alvo = index + direcao;
        if (alvo < 0 || alvo >= banners.length) return;
        const reordenados = [...banners];
        [reordenados[index], reordenados[alvo]] = [reordenados[alvo], reordenados[index]];
        setBanners(reordenados);
        const res = await fetch(`${apiUrl}/api/banners/reordenar`, {
            method: 'PUT', headers: headers(), body: JSON.stringify({ ids: reordenados.map(b => b.id) }),
        });
        if (res.ok) setBanners(await res.json());
        else { toast.error('Erro ao reordenar'); carregar(); }
    };

    const formatData = (d?: string) => d ? new Date(d).toLocaleDateString('pt-BR') : '—';

    if (loading) return (
        <div className={`flex items-center justify-center ${embutido ? 'py-10' : 'min-h-[60vh]'}`}>
            <LoadingSpinner size="lg" />
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
                <div>
                    {embutido
                        ? <h4 className="text-sm font-semibold text-gray-800">Banners de imagem</h4>
                        : <h1 className="text-2xl font-bold text-gray-900">Banners e Promoções</h1>}
                    <p className="text-gray-500 mt-0.5 text-sm">
                        Passam sozinhos quando há mais de um. Cada um pode levar a um produto. Ficam salvos na hora.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={abrirNovo}
                    className="shrink-0 flex items-center gap-2 px-4 py-2 bg-[#e9463c] text-white rounded-xl text-sm font-semibold hover:bg-[#d42e24] transition-colors shadow-sm"
                >
                    <Plus className="w-4 h-4" />
                    Novo banner
                </button>
            </div>

            {banners.length === 0 ? (
                <div className={`rounded-2xl border p-12 text-center ${embutido ? 'border-dashed border-gray-200 bg-gray-50' : 'bg-white border-gray-100'}`}>
                    <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="font-semibold text-gray-600 mb-1">Nenhum banner criado</p>
                    <p className="text-gray-400 text-sm">Sem banner, a loja usa a foto de capa (ou a cor da marca) no topo.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {banners.map((banner, index) => {
                        const expirado = banner.dataFim && new Date(banner.dataFim) < new Date();
                        const aguardando = banner.dataInicio && new Date(banner.dataInicio) > new Date();
                        const status = !banner.ativo ? 'inativo' : expirado ? 'expirado' : aguardando ? 'agendado' : 'ativo';
                        const statusColor = { ativo: 'bg-green-100 text-green-700', inativo: 'bg-gray-100 text-gray-500', expirado: 'bg-red-100 text-red-600', agendado: 'bg-blue-100 text-blue-700' }[status];

                        return (
                            <div key={banner.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
                                <div className="flex flex-col gap-1">
                                    <button type="button" onClick={() => mover(index, -1)} disabled={index === 0} className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
                                        <ArrowUp className="w-4 h-4" />
                                    </button>
                                    <button type="button" onClick={() => mover(index, 1)} disabled={index === banners.length - 1} className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">
                                        <ArrowDown className="w-4 h-4" />
                                    </button>
                                </div>

                                <img src={banner.imagemUrl} alt={banner.titulo || 'Banner'} className="w-32 h-16 object-cover rounded-lg bg-gray-100 shrink-0" />

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-gray-900 truncate">
                                            {banner.linkUrl?.startsWith(PREFIXO_PRODUTO)
                                                ? produtos.find(p => `${PREFIXO_PRODUTO}${p.id}` === banner.linkUrl)?.nome || 'Produto'
                                                : banner.titulo || 'Só imagem'}
                                        </span>
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${statusColor}`}>{status}</span>
                                    </div>
                                    {banner.subtitulo && <p className="text-sm text-gray-500 truncate">{banner.subtitulo}</p>}
                                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                                        {banner.linkUrl?.startsWith(PREFIXO_PRODUTO) && <span>Botão abre o produto</span>}
                                        {banner.cupomCodigo && <span className="font-mono">{banner.cupomCodigo}</span>}
                                        {(banner.dataInicio || banner.dataFim) && (
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3" /> {formatData(banner.dataInicio)} → {formatData(banner.dataFim)}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    <button type="button" onClick={() => toggleAtivo(banner)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${banner.ativo ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                                        {banner.ativo ? 'Ativo' : 'Inativo'}
                                    </button>
                                    <button type="button" onClick={() => abrirEdicao(banner)} className="px-3 py-1.5 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-100">
                                        Editar
                                    </button>
                                    <button type="button" onClick={() => deletar(banner.id)} className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors" title="Excluir banner">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal novo banner */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="font-bold text-lg text-gray-900">{editandoId ? 'Editar banner' : 'Novo banner'}</h2>
                            <button type="button" onClick={fecharModal} className="p-2 rounded-full bg-gray-100 hover:bg-gray-200">
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        <form onSubmit={salvar} className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Imagem <span className="text-red-500">*</span></label>
                                {form.imagemUrl ? (
                                    <div className="relative">
                                        <img src={form.imagemUrl} alt="Preview" className="w-full h-32 object-cover rounded-xl" />
                                        <button type="button" onClick={() => setForm(p => ({ ...p, imagemUrl: '' }))}
                                            className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-black/80 rounded-full text-white">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                ) : (
                                    <label className="flex flex-col items-center justify-center gap-2 w-full h-32 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#e9463c]/40 hover:bg-gray-50 transition-colors">
                                        {enviandoImagem ? <Loader2 className="w-6 h-6 text-gray-400 animate-spin" /> : <Upload className="w-6 h-6 text-gray-400" />}
                                        <span className="text-sm text-gray-400">{enviandoImagem ? 'Enviando...' : 'Clique para enviar (recomendado 1920×1080, horizontal)'}</span>
                                        <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={enviandoImagem} />
                                    </label>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Produto do banner</label>
                                <select
                                    value={form.linkUrl.startsWith(PREFIXO_PRODUTO) ? form.linkUrl : ''}
                                    onChange={e => setForm(p => ({ ...p, linkUrl: e.target.value }))}
                                    className={CAMPO}
                                >
                                    <option value="">Nenhum — só a imagem</option>
                                    {produtos.map(p => <option key={p.id} value={`${PREFIXO_PRODUTO}${p.id}`}>{p.nome}</option>)}
                                </select>
                                <p className="text-xs text-gray-500 mt-1">Com produto, o banner ganha um botão que abre esse produto na loja.</p>
                            </div>
                            {cupons.length > 0 && (
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Cupom em destaque</label>
                                <select
                                    value={form.cupomCodigo}
                                    onChange={e => setForm(p => ({ ...p, cupomCodigo: e.target.value }))}
                                    className={CAMPO}
                                >
                                    <option value="">Nenhum</option>
                                    {cupons.map(c => <option key={c.id} value={c.codigo}>{c.codigo}</option>)}
                                </select>
                            </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Início da vigência</label>
                                    <input
                                        type="date"
                                        onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                                        value={form.dataInicio}
                                        onChange={e => setForm(p => ({ ...p, dataInicio: e.target.value }))}
                                        className={CAMPO}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">Fim da vigência</label>
                                    <input
                                        type="date"
                                        onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()}
                                        value={form.dataFim}
                                        onChange={e => setForm(p => ({ ...p, dataFim: e.target.value }))}
                                        className={CAMPO}
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-gray-500 -mt-2">Deixe vazio para exibir sem data de início/fim definida</p>

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={fecharModal} className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50">
                                    Cancelar
                                </button>
                                <button type="submit" disabled={salvando || enviandoImagem} className="flex-1 px-4 py-2.5 bg-[#e9463c] text-white rounded-xl font-bold hover:bg-[#d42e24] disabled:opacity-70 flex items-center justify-center gap-2">
                                    {salvando ? <><Loader2 className="w-4 h-4 animate-spin" /> Salvando...</> : editandoId ? 'Salvar banner' : 'Criar banner'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
