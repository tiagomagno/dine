'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { clienteService } from '@/services/cliente.service';
import { toast } from 'react-hot-toast';
import { ShoppingCart, Plus, Minus, X, Receipt, CheckCircle, Loader2, Star, User, Phone, ArrowRight, Clock, Copy, Search, PlayCircle, LayoutGrid } from 'lucide-react';
import { ProdutoMidia } from '@/components/loja/ProdutoMidia';
import { BarraOferta, MenuLoja, HeroLoja, SeloNota, TituloSecao, CardProduto, Carrossel, RodapeLoja, PainelContato, PainelComanda, MenuInferior, iconeCategoria } from '@/components/loja/Vitrine';
import { redesDaLoja } from '@/lib/redesSociais';
import { ThemeToggle } from '@/components/ThemeToggle';
import { obterStatusHorario, obterHorarios } from '@/lib/horario';
import { fonteDisplay } from '@/lib/fontesLoja';
import { corLegivel } from '@/lib/cores';
import { useTheme } from 'next-themes';
import { io } from 'socket.io-client';
import { config } from '@/lib/config';
import { fetchFeatureFlagsPublicas, DEFAULT_FEATURES, type FeatureKey } from '@/lib/features';

import { nomeMesa } from '@/lib/mesa';
import { ChamarGarcom } from '@/components/loja/ChamarGarcom';
import { PerfilCasa } from '@/components/loja/PerfilCasa';
import { PedidoEnviado, type ItemEnviado } from '@/components/loja/PedidoEnviado';
import { avisarPronto, novosProntos, prepararAviso } from '@/lib/aviso';
const CORES_PADRAO = '#F26B21';
const TODAS = '__todas__';
/** Marca que o cliente escolheu o tema na mão (aí o tema padrão da loja não se impõe) */
const CHAVE_TEMA_CLIENTE = 'dine:loja-tema-escolhido';

/** Remove acentos e caixa para a busca ("pao" encontra "Pão") */
const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

type Fase = 'carregando' | 'checkin' | 'catalogo' | 'nao-encontrada';

export default function LojaPage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const router = useRouter();
    const slug = params.slug as string;
    // Comanda desta pessoa neste celular. A mesa é só o acesso: cada pessoa
    // tem a sua comanda (com nome) e volta nela ao reabrir a loja.
    const chaveComanda = `loja:${slug}:comanda`;
    const mesaId = searchParams.get('mesa');
    // ?preview=1 → o dono vendo a própria loja de dentro do painel: vai direto
    // ao cardápio, sem abrir comanda, e não envia pedido. Só muda a interface;
    // criar pedido continua exigindo comanda no backend.
    const modoPreview = searchParams.get('preview') === '1';
    const { setTheme } = useTheme();

    const [fase, setFase] = useState<Fase>('carregando');
    const [estabelecimento, setEstabelecimento] = useState<any>(null);
    const [banners, setBanners] = useState<Array<{ id: string; imagemUrl: string; titulo?: string; subtitulo?: string; cupomCodigo?: string; linkUrl?: string }>>([]);
    const [bannerAtivo, setBannerAtivo] = useState(0);
    const [destaques, setDestaques] = useState<{ maisPedidos: string[]; avaliacao: { media: number; total: number } | null }>({ maisPedidos: [], avaliacao: null });
    const [mesaInfo, setMesaInfo] = useState<any>(null);
    // Módulos opcionais (delivery, cupom, pagamento online, avaliação) só
    // aparecem quando o superadmin os liga — ver lib/features.ts
    const [features, setFeatures] = useState<Record<FeatureKey, boolean>>(DEFAULT_FEATURES);
    const [comanda, setComanda] = useState<any>(null);
    const [modoDelivery, setModoDelivery] = useState(false);
    const [checkinForm, setCheckinForm] = useState({ nome: '', telefone: '' });
    const [enviandoCheckin, setEnviandoCheckin] = useState(false);

    const [cardapio, setCardapio] = useState<any[]>([]);
    const [carrinho, setCarrinho] = useState<any[]>([]);
    const [carregandoCardapio, setCarregandoCardapio] = useState(false);
    const [activeCategory, setActiveCategory] = useState<string | null>(TODAS);
    const [busca, setBusca] = useState('');
    const [showCarrinho, setShowCarrinho] = useState(false);
    const [showContato, setShowContato] = useState(false);
    const [showComanda, setShowComanda] = useState(false);
    const [ultimoAdicionado, setUltimoAdicionado] = useState<{ id: string; vez: number } | null>(null);
    const [noCardapio, setNoCardapio] = useState(false);
    const [focoBusca, setFocoBusca] = useState(false);
    // Celular: a busca fica escondida e aparece suspensa ao tocar em "Buscar"
    const [buscaAberta, setBuscaAberta] = useState(false);

    // Acompanhamento ao vivo da comanda: o servidor avisa (Socket.IO, sala só
    // desta comanda) quando um pedido muda de status; a tela relê a comanda.
    // Reserva: relê a cada 30s e ao voltar para a tela (celular desbloqueado).
    const codigoComanda: string | undefined = comanda?.codigo;
    const pedidosRef = useRef<any[]>([]);
    pedidosRef.current = comanda?.pedidos ?? [];
    useEffect(() => {
        if (!codigoComanda || modoPreview) return;
        let ativo = true;
        const liberarAviso = prepararAviso();
        const reler = async () => {
            try {
                const atual = await clienteService.obterComanda(codigoComanda);
                if (!ativo) return;
                const pedidos = atual.pedidos ?? [];
                if (atual.tipoComanda !== 'delivery' && novosProntos(pedidosRef.current, pedidos).length > 0) {
                    avisarPronto();
                    toast.success('Seu pedido está pronto!', { duration: 8000 });
                }
                // O aviso só toca na mudança para "pronto"
                pedidosRef.current = pedidos;
                setComanda(atual);
            } catch { /* mantém o que já tinha */ }
        };
        const socket = io(config.socketUrl, { transports: ['websocket', 'polling'] });
        const entrar = () => socket.emit('join:comanda', codigoComanda);
        socket.on('connect', entrar);
        socket.on('comanda:atualizada', reler);
        const intervalo = setInterval(reler, 30000);
        const aoVoltar = () => { if (document.visibilityState === 'visible') reler(); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => {
            ativo = false;
            liberarAviso();
            socket.disconnect();
            clearInterval(intervalo);
            document.removeEventListener('visibilitychange', aoVoltar);
        };
    }, [codigoComanda, modoPreview]);

    // Item esgotado ou reposto: a cozinha/bar muda e a loja aberta relê o
    // cardápio na hora (e ao voltar para a tela, se o aviso tiver se perdido)
    const lojaId: string | undefined = estabelecimento?.id;
    useEffect(() => {
        if (!lojaId || fase !== 'catalogo') return;
        let ativo = true;
        const reler = async () => {
            try {
                const dados = await clienteService.visualizarCardapio(lojaId);
                if (ativo) setCardapio(dados.categorias);
            } catch { /* mantém o que já tinha */ }
        };
        const socket = io(config.socketUrl, { transports: ['websocket', 'polling'] });
        socket.on('connect', () => socket.emit('join:cardapio', lojaId));
        socket.on('cardapio:atualizado', reler);
        const aoVoltar = () => { if (document.visibilityState === 'visible') reler(); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => {
            ativo = false;
            socket.disconnect();
            document.removeEventListener('visibilitychange', aoVoltar);
        };
    }, [lojaId, fase]);

    // O que esgotou sai da sacola (e o detalhe do item, se aberto, fecha)
    useEffect(() => {
        if (cardapio.length === 0) return;
        const disponiveis = new Set(cardapio.flatMap((c: any) => (c.produtos ?? []).map((p: any) => p.id)));
        const fora = carrinho.filter((item) => !disponiveis.has(item.produtoId));
        if (fora.length > 0) {
            setCarrinho((atual) => atual.filter((item) => disponiveis.has(item.produtoId)));
            toast.error(`Esgotou e saiu da sacola: ${fora.map((i) => i.produto.nome).join(', ')}`, { duration: 8000 });
        }
        if (produtoModal && !disponiveis.has(produtoModal.id)) {
            setProdutoModal(null);
            toast.error(`${produtoModal.nome} acabou de esgotar`);
        }
        // Só quando o cardápio muda
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cardapio]);

    // Menu inferior: "Início" no topo, "Cardápio" depois de rolar até ele
    useEffect(() => {
        const aoRolar = () => {
            const alvo = document.getElementById('cardapio');
            setNoCardapio(!!alvo && alvo.getBoundingClientRect().top <= 140);
        };
        window.addEventListener('scroll', aoRolar, { passive: true });
        aoRolar();
        return () => window.removeEventListener('scroll', aoRolar);
    }, [fase]);
    const [carregandoComanda, setCarregandoComanda] = useState(false);
    const [sending, setSending] = useState(false);
    // Trava imediata contra toque duplo (o botão só desabilita no próximo desenho)
    const enviandoRef = useRef(false);
    // Itens do último envio: enquanto houver, mostra a confirmação
    const [enviado, setEnviado] = useState<ItemEnviado[] | null>(null);
    const fecharEnviado = useCallback(() => setEnviado(null), []);
    const [pedidoMinimo, setPedidoMinimo] = useState<number | null>(null);

    // Modal de adicionais
    const [produtoModal, setProdutoModal] = useState<any | null>(null);
    const [selecoes, setSelecoes] = useState<Record<string, string[]>>({});
    const [ingredientesRemovidosModal, setIngredientesRemovidosModal] = useState<string[]>([]);
    const [observacaoModal, setObservacaoModal] = useState('');
    const [quantidadeModal, setQuantidadeModal] = useState(1);

    // Cupom
    const [cupomInput, setCupomInput] = useState('');
    const [cupomAplicado, setCupomAplicado] = useState<{ codigo: string; desconto: number; mensagem: string } | null>(null);
    const [validandoCupom, setValidandoCupom] = useState(false);

    // Divisão de conta e avaliação (somente comanda de mesa/individual)
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showRatingModal, setShowRatingModal] = useState(false);
    const [splitOption, setSplitOption] = useState<'integral' | 'pessoas'>('integral');
    const [peopleCount, setPeopleCount] = useState(2);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [ratingAtm, setRatingAtm] = useState(0);
    const [ratingFood, setRatingFood] = useState(0);
    const [comentario, setComentario] = useState('');

    // ── Resolução da loja + contexto (mesa / delivery / individual) ──
    useEffect(() => {
        const iniciar = async () => {
            try {
                const [est, flags] = await Promise.all([
                    clienteService.resolverLoja(slug),
                    fetchFeatureFlagsPublicas(),
                ]);
                setEstabelecimento(est);
                setFeatures(flags);

                // Tema padrão da loja — vale enquanto o cliente não escolher outro
                // pelo botão sol/lua (no preview do dono, sempre o da loja)
                const cfgLoja = (est.configuracoes && typeof est.configuracoes === 'object') ? est.configuracoes as Record<string, unknown> : {};
                if (modoPreview || !localStorage.getItem(CHAVE_TEMA_CLIENTE)) {
                    setTheme(cfgLoja.temaLoja === 'claro' ? 'light' : 'dark');
                }

                clienteService.listarBanners(slug).then(setBanners).catch(() => setBanners([]));
                clienteService.destaquesLoja(slug).then(setDestaques).catch(() => {});

                if (modoPreview) {
                    setFase('catalogo');
                    return;
                }

                // Retoma a comanda própria salva neste celular (se ainda estiver aberta)
                const retomarComanda = async () => {
                    const codigo = localStorage.getItem(chaveComanda);
                    if (!codigo) return null;
                    try {
                        const c = await clienteService.obterComanda(codigo);
                        if (c && c.estabelecimentoId === est.id && ['ativa', 'aguardando_pagamento'].includes(c.status)) return c;
                    } catch { /* comanda não existe mais */ }
                    localStorage.removeItem(chaveComanda);
                    return null;
                };

                if (mesaId) {
                    const info = await clienteService.escanearMesa(est.id, mesaId);
                    setMesaInfo(info);
                    const propria = await retomarComanda();
                    if (propria) {
                        setComanda(propria);
                        setFase('catalogo');
                    } else {
                        setFase('checkin');
                    }
                    return;
                }

                const cfg = (est.configuracoes && typeof est.configuracoes === 'object') ? est.configuracoes as Record<string, unknown> : {};
                if (cfg.aceitaDelivery === true && flags.delivery) {
                    setModoDelivery(true);
                    setFase('catalogo');
                } else {
                    const propria = await retomarComanda();
                    if (propria) {
                        setComanda(propria);
                        setFase('catalogo');
                    } else {
                        setFase('checkin');
                    }
                }
            } catch (error) {
                toast.error('Loja não encontrada');
                setFase('nao-encontrada');
            }
        };

        if (slug) iniciar();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug, mesaId, modoPreview]);

    // ── Carrossel de banners: avança automaticamente a cada 6s ──
    useEffect(() => {
        if (banners.length < 2) return;
        const timer = setInterval(() => setBannerAtivo(i => (i + 1) % banners.length), 6000);
        return () => clearInterval(timer);
    }, [banners.length]);

    // ── Carregar cardápio ao entrar na fase catálogo ──
    useEffect(() => {
        const carregarCardapio = async () => {
            if (fase !== 'catalogo' || !estabelecimento) return;
            setCarregandoCardapio(true);
            try {
                const cardapioData = await clienteService.visualizarCardapio(estabelecimento.id);
                setCardapio(cardapioData.categorias);
                setPedidoMinimo(cardapioData.pedidoMinimo);
            } catch (error) {
                toast.error('Erro ao carregar cardápio');
            } finally {
                setCarregandoCardapio(false);
            }
        };
        carregarCardapio();
    }, [fase, estabelecimento]);

    // ── Persistência do carrinho durante a navegação (chave própria, separada
    // do handoff pro delivery que usa a chave 'carrinho') ──
    const carrinhoStorageKey = `loja:${slug}:carrinho`;
    const primeiraExecucaoSalvar = useRef(true);

    useEffect(() => {
        if (!slug) return;
        try {
            const salvo = localStorage.getItem(carrinhoStorageKey);
            if (salvo) setCarrinho(JSON.parse(salvo));
        } catch { /* ignora carrinho corrompido */ }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug]);

    useEffect(() => {
        if (!slug) return;
        // Pula a primeira execução: nesse ponto o carrinho ainda é o valor
        // inicial (vazio), antes do efeito de carregamento acima ter tido
        // chance de aplicar o que veio do localStorage — salvar aqui
        // sobrescreveria o carrinho salvo com um array vazio.
        if (primeiraExecucaoSalvar.current) {
            primeiraExecucaoSalvar.current = false;
            return;
        }
        localStorage.setItem(carrinhoStorageKey, JSON.stringify(carrinho));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [carrinho, slug]);

    const submitCheckin = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!checkinForm.nome || !checkinForm.telefone) return;
        setEnviandoCheckin(true);
        try {
            const novaComanda = await clienteService.criarComanda({
                estabelecimentoId: estabelecimento.id,
                mesaId: mesaId || undefined,
                tipoComanda: mesaId ? 'mesa' : 'individual',
                nomeCliente: checkinForm.nome,
                telefoneCliente: checkinForm.telefone,
                formaPagamento: mesaId ? 'final' : 'imediato',
            });
            setComanda(novaComanda);
            localStorage.setItem(chaveComanda, novaComanda.codigo);
            toast.success(`Bem-vindo, ${checkinForm.nome.trim().split(' ')[0]}!`);
            setFase('catalogo');
        } catch (error: any) {
            toast.error(error?.message || 'Erro ao iniciar atendimento');
        } finally {
            setEnviandoCheckin(false);
        }
    };

    const addToCart = (
        produto: any,
        adicionaisIds: string[] = [],
        adicionaisLabels: string[] = [],
        adicionaisTotal = 0,
        ingredientesRemovidos: string[] = [],
        observacoes = '',
        quantidade = 1,
    ) => {
        const temCustomizacao = adicionaisIds.length > 0 || ingredientesRemovidos.length > 0 || !!observacoes;
        setCarrinho(prev => {
            if (!temCustomizacao) {
                const existing = prev.find(item => item.produtoId === produto.id && !item.adicionaisIds?.length && !item.ingredientesRemovidos?.length && !item.observacoes);
                if (existing) {
                    return prev.map(item => item === existing ? { ...item, quantidade: item.quantidade + quantidade } : item);
                }
            }
            return [...prev, { produtoId: produto.id, produto, quantidade, adicionaisIds, adicionaisLabels, adicionaisTotal, ingredientesRemovidos, observacoes }];
        });
        // Sem aviso no topo: o retorno é a animação no card e no contador da sacola
        setUltimoAdicionado({ id: produto.id, vez: Date.now() });
    };

    const abrirModalAdicionais = (produto: any) => {
        setSelecoes({});
        setIngredientesRemovidosModal([]);
        setObservacaoModal('');
        setQuantidadeModal(1);
        setProdutoModal(produto);
    };

    // "+" do card: produto sem opção obrigatória entra direto no carrinho;
    // com opção obrigatória abre o detalhe para escolher.
    const adicionarRapido = (produto: any) => {
        const precisaEscolher = (produto.adicionalGrupos ?? []).some((g: any) => g.obrigatorio);
        if (precisaEscolher) abrirModalAdicionais(produto);
        else addToCart(produto);
    };

    const toggleIngredienteRemovido = (nome: string) => {
        setIngredientesRemovidosModal(prev => prev.includes(nome) ? prev.filter(i => i !== nome) : [...prev, nome]);
    };

    const handleSelecionar = (grupoId: string, adicionalId: string, maxSelecoes: number) => {
        setSelecoes(prev => {
            const atual = prev[grupoId] ?? [];
            if (atual.includes(adicionalId)) {
                return { ...prev, [grupoId]: atual.filter(id => id !== adicionalId) };
            }
            if (maxSelecoes === 1) return { ...prev, [grupoId]: [adicionalId] };
            if (atual.length >= maxSelecoes) return prev;
            return { ...prev, [grupoId]: [...atual, adicionalId] };
        });
    };

    const confirmarAdicionais = () => {
        if (!produtoModal) return;
        for (const grupo of produtoModal.adicionalGrupos ?? []) {
            if (grupo.obrigatorio && !(selecoes[grupo.id]?.length)) {
                toast.error(`Selecione uma opção em "${grupo.nome}"`);
                return;
            }
        }
        const todosIds: string[] = [];
        const todosLabels: string[] = [];
        let totalAdicionais = 0;
        for (const grupo of produtoModal.adicionalGrupos ?? []) {
            for (const opcaoId of selecoes[grupo.id] ?? []) {
                const opcao = grupo.opcoes.find((o: any) => o.id === opcaoId);
                if (opcao) {
                    todosIds.push(opcao.id);
                    todosLabels.push(Number(opcao.preco) > 0 ? `${opcao.nome} (+R$${Number(opcao.preco).toFixed(2)})` : opcao.nome);
                    totalAdicionais += Number(opcao.preco);
                }
            }
        }
        addToCart(produtoModal, todosIds, todosLabels, totalAdicionais, ingredientesRemovidosModal, observacaoModal.trim(), quantidadeModal);
        setProdutoModal(null);
    };

    const updateQuantity = (produtoId: string, delta: number) => {
        setCarrinho(prev => prev.map(item => {
            if (item.produtoId === produtoId) {
                const newQty = item.quantidade + delta;
                return newQty > 0 ? { ...item, quantidade: newQty } : item;
            }
            return item;
        }));
    };

    const removeItem = (produtoId: string) => {
        setCarrinho(prev => prev.filter(item => item.produtoId !== produtoId));
    };

    const finalizarParaDelivery = () => {
        localStorage.setItem('carrinho', JSON.stringify(
            carrinho.map(item => ({
                produtoId: item.produtoId,
                nome: item.produto.nome,
                preco: Number(item.produto.precoPromocional || item.produto.preco),
                quantidade: item.quantidade,
                imagemUrl: item.produto.imagemUrl,
            }))
        ));
        const cfg = (estabelecimento?.configuracoes && typeof estabelecimento.configuracoes === 'object') ? estabelecimento.configuracoes as Record<string, unknown> : {};
        const taxa = typeof cfg.taxaEntrega === 'number' ? cfg.taxaEntrega : parseFloat(String(cfg.taxaEntrega ?? '0')) || 0;
        const retirada = cfg.aceitaRetirada === true ? '1' : '0';
        router.push(`/pedido/delivery?id=${estabelecimento.id}&taxa=${taxa}&retirada=${retirada}`);
    };

    const enviarPedido = async () => {
        if (carrinho.length === 0) return;

        if (modoPreview) {
            toast('Modo visualização: o pedido não é enviado.', { icon: '👀' });
            return;
        }

        if (modoDelivery) {
            finalizarParaDelivery();
            return;
        }

        if (enviandoRef.current) return;
        enviandoRef.current = true;
        setSending(true);
        const pedidosAntes = comanda?.pedidos?.length ?? 0;
        const concluirEnvio = async () => {
            setEnviado(carrinho);
            setCarrinho([]);
            setShowCarrinho(false);
            const comandaAtualizada = await clienteService.obterComanda(comanda.codigo);
            setComanda(comandaAtualizada);
        };
        try {
            await clienteService.criarPedido({
                comandaId: comanda.id,
                itens: carrinho.map(item => ({
                    produtoId: item.produtoId,
                    quantidade: item.quantidade,
                    observacoes: item.observacoes || undefined,
                    adicionaisIds: item.adicionaisIds?.length ? item.adicionaisIds : undefined,
                    ingredientesRemovidos: item.ingredientesRemovidos?.length ? item.ingredientesRemovidos : undefined,
                })),
                cupomCodigo: cupomAplicado?.codigo,
            });
            await concluirEnvio();
        } catch (error) {
            // A resposta pode falhar depois de o pedido já ter sido gravado
            // (rede instável, erro ao montar a resposta). Antes de deixar os
            // itens na sacola — e o cliente reenviar em duplicidade —, confere
            // se a comanda ganhou pedidos novos.
            try {
                const conferida = await clienteService.obterComanda(comanda.codigo);
                if ((conferida?.pedidos?.length ?? 0) > pedidosAntes) {
                    await concluirEnvio();
                    return;
                }
            } catch { /* sem como conferir: trata como erro */ }
            toast.error('Não foi possível enviar o pedido. Tente de novo.');
        } finally {
            enviandoRef.current = false;
            setSending(false);
        }
    };

    const handlePagarParcial = async () => {
        setPaymentLoading(true);
        const valorPago = splitOption === 'pessoas'
            ? (Number(comanda.totalAcumulado) / peopleCount)
            : Number(comanda.totalAcumulado);

        try {
            await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/pagamentos-parciais/${comanda.id}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    telefoneCliente: comanda.telefoneCliente,
                    nomeCliente: comanda.nomeCliente,
                    valor: valorPago,
                    metodoPagamento: 'pix',
                }),
            });
            toast.success('Pagamento registrado com sucesso!');
            setShowPaymentModal(false);
            setShowRatingModal(true);
        } catch (e) {
            toast.error('Erro ao pagar');
        } finally {
            setPaymentLoading(false);
        }
    };

    const handleAvaliar = async () => {
        try {
            await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/avaliacoes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    estabelecimentoId: comanda.estabelecimentoId,
                    comandaId: comanda.id,
                    notaAtendimento: ratingAtm,
                    notaComida: ratingFood,
                    comentario,
                }),
            });
            toast.success('Obrigado pela sua avaliação! 🌟');
            setShowRatingModal(false);
        } catch (e) {
            toast.error('Erro ao salvar avaliação');
        }
    };

    const cartTotal = carrinho.reduce((acc, item) => {
        const preco = item.produto.precoPromocional || item.produto.preco;
        return acc + ((Number(preco) + (item.adicionaisTotal ?? 0)) * item.quantidade);
    }, 0);

    const cartCount = carrinho.reduce((acc, item) => acc + item.quantidade, 0);

    const aplicarCupom = async () => {
        if (!cupomInput.trim() || !estabelecimento) return;
        setValidandoCupom(true);
        try {
            const resultado = await clienteService.validarCupom({
                codigo: cupomInput.trim().toUpperCase(),
                estabelecimentoId: estabelecimento.id,
                total: cartTotal,
            });
            setCupomAplicado({ codigo: cupomInput.trim().toUpperCase(), desconto: resultado.desconto, mensagem: resultado.mensagem });
            toast.success(resultado.mensagem, { icon: '🎟️' });
        } catch (e: any) {
            toast.error(e?.response?.data?.error || 'Cupom inválido');
            setCupomAplicado(null);
        } finally {
            setValidandoCupom(false);
        }
    };

    const isDeliveryContext = modoDelivery || comanda?.tipoComanda === 'delivery';
    const abaixoDoMinimo = isDeliveryContext && pedidoMinimo !== null && carrinho.length > 0 && cartTotal < pedidoMinimo;
    const faltaParaMinimo = pedidoMinimo !== null ? Math.max(0, pedidoMinimo - cartTotal) : 0;
    const formatBRL = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

    const cfg = (estabelecimento?.configuracoes && typeof estabelecimento.configuracoes === 'object')
        ? estabelecimento.configuracoes as Record<string, unknown>
        : {};
    const corPrimaria = (cfg.corPrimaria as string) || CORES_PADRAO;
    // Marca de duas cores: a secundária complementa (sem ela, repete a principal)
    const corSecundaria = (cfg.corSecundaria as string) || corPrimaria;
    // Onde cada cor aparece (Configurações da loja > Identidade)
    const aplicacao = (cfg.coresAplicacao && typeof cfg.coresAplicacao === 'object' ? cfg.coresAplicacao : {}) as Record<string, string>;
    const corDe = (elemento: string) => (aplicacao[elemento] === 'secundaria' ? corSecundaria : corPrimaria);
    const variaveisLoja = {
        '--brand': corPrimaria,
        '--brand-2': corSecundaria,
        '--cor-botao': corDe('botoes'),
        '--cor-etiqueta': corDe('etiquetas'),
        '--cor-titulo': corDe('tituloBanner'),
        '--cor-categoria': corDe('categoriaAtiva'),
        '--font-loja-display': fonteDisplay(cfg.fonteTitulos),
        // Textos de destaque sempre legíveis: principal ou secundária, a que
        // tiver contraste com o fundo (escuro/claro); senão branco/preto
        '--destaque-escuro': corLegivel([corPrimaria, corSecundaria], '#0e0e0e'),
        '--destaque-claro': corLegivel([corPrimaria, corSecundaria], '#f9fafb'),
        '--titulo-hero': corLegivel([corDe('tituloBanner'), corPrimaria, corSecundaria], '#0b0b0b'),
    } as React.CSSProperties;
    const statusHorario = obterStatusHorario(cfg);
    const nomeLoja = (cfg.nomeFantasia as string) || estabelecimento?.nome || '';
    const logoUrl = (cfg.logoUrl as string) || '';
    const capaUrl = (cfg.capaUrl as string) || '';
    const iniciaisLoja = nomeLoja.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p: string) => p[0]).join('').toUpperCase() || '?';

    const enderecoLoja = [
        [cfg.logradouro, cfg.numero].filter(Boolean).join(', '),
        cfg.bairro,
        [estabelecimento?.cidade, estabelecimento?.estado].filter(Boolean).join('/'),
    ].filter(Boolean).join(' — ') || estabelecimento?.endereco || '';
    const bannerOferta = features.relacionamento ? banners.find(b => !!b.cupomCodigo) : undefined;
    const chamadaHero = mesaId && comanda?.mesaRelacao
        ? `${nomeMesa(comanda.mesaRelacao.numero)}${comanda?.nomeCliente ? ` · Olá, ${comanda.nomeCliente}` : ''}`
        : comanda ? `Olá, ${comanda.nomeCliente}` : 'Cardápio digital';
    const subtituloHero = modoDelivery
        ? 'Escolha seus favoritos e receba onde estiver.'
        : 'Escolha, peça pelo celular e acompanhe tudo por aqui.';
    const campoBusca = (
        <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            {/* type="text" + autoComplete off: sem sugestões do navegador por cima da loja */}
            <input
                type="text"
                inputMode="search"
                enterKeyHint="search"
                data-busca-loja
                onFocus={() => setFocoBusca(true)}
                onBlur={(e) => { setFocoBusca(false); if (!e.currentTarget.value) setBuscaAberta(false); }}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                value={busca}
                onChange={e => { setBusca(e.target.value); window.scrollTo({ top: 0 }); }}
                placeholder="Buscar no cardápio..."
                aria-label="Buscar no cardápio"
                className="w-full pl-10 pr-20 py-2.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl text-sm text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-2 focus:ring-[var(--brand)]/30 focus:border-[var(--brand)]"
            />
            {busca && (
                <button
                    type="button"
                    onClick={() => { setBusca(''); setBuscaAberta(false); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold underline underline-offset-2 text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]"
                >
                    Limpar
                </button>
            )}
        </div>
    );
    const focarBusca = () => {
        setBuscaAberta(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        // espera a barra suspensa aparecer para focar (abre o teclado)
        requestAnimationFrame(() => {
            const campo = [...document.querySelectorAll<HTMLInputElement>('[data-busca-loja]')].find(el => el.offsetParent !== null);
            campo?.focus();
        });
    };
    const fecharBuscaCelular = () => { setBusca(''); setBuscaAberta(false); };
    const mostrarBuscaCelular = buscaAberta || !!busca;
    const abaMenu = showCarrinho ? 'sacola' : showComanda ? 'comanda' : (focoBusca || busca) ? 'buscar' : noCardapio ? 'cardapio' : 'inicio';

    // "Minha comanda": relê a comanda (status mudam na cozinha/bar) ao abrir
    const abrirComanda = async () => {
        setShowComanda(true);
        if (!comanda?.codigo) return;
        setCarregandoComanda(true);
        try { setComanda(await clienteService.obterComanda(comanda.codigo)); }
        catch { /* mantém o que já tinha */ }
        finally { setCarregandoComanda(false); }
    };
    const qtdNoCarrinho = (produtoId: string) => carrinho.filter(i => i.produtoId === produtoId).reduce((a, i) => a + i.quantidade, 0);

    // "Mais pedidos" vem das vendas; sem vendas ainda, mostra os marcados como destaque
    const produtosComCategoria = cardapio.flatMap((cat: any) => cat.produtos.map((p: any) => ({ ...p, __categoriaNome: cat.nome })));
    const porId = new Map(produtosComCategoria.map((p: any) => [p.id, p]));
    const maisVendidos = destaques.maisPedidos.map(id => porId.get(id)).filter(Boolean);
    const vitrineDestaque = maisVendidos.length > 0
        ? { titulo: 'Mais pedidos', produtos: maisVendidos, porVendas: true }
        : { titulo: 'Destaques da casa', produtos: produtosComCategoria.filter((p: any) => p.destaque), porVendas: false };

    // Vitrine: categoria escolhida (ou todas) filtrada pela busca
    const termoBusca = normalizar(busca.trim());
    const categoriasVisiveis = cardapio
        .filter(cat => termoBusca || activeCategory === TODAS || activeCategory === cat.id)
        .map(cat => ({
            ...cat,
            produtos: termoBusca
                ? cat.produtos.filter((p: any) => normalizar(`${p.nome} ${p.descricao ?? ''}`).includes(termoBusca))
                : cat.produtos,
        }))
        .filter(cat => cat.produtos.length > 0);

    const copiarCupom = (codigo: string) => {
        navigator.clipboard.writeText(codigo);
        toast.success(`Cupom ${codigo} copiado!`);
    };

    // ── Fase: carregando ──
    if (fase === 'carregando') {
        return <div className="h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;
    }

    // ── Fase: loja não encontrada ──
    if (fase === 'nao-encontrada') {
        return <div className="p-8 text-center text-gray-500">Loja não encontrada</div>;
    }

    // ── Fase: check-in (nome/telefone) para mesa ou pedido individual presencial ──
    if (fase === 'checkin') {
        return (
            <div style={variaveisLoja} className="relative min-h-screen bg-gray-50 dark:bg-[#0e0e0e] flex flex-col pb-12">
                <PerfilCasa
                    nome={nomeLoja}
                    logoUrl={logoUrl}
                    iniciais={iniciaisLoja}
                    capaUrl={capaUrl}
                    capaPosicaoY={typeof cfg.capaPosicaoY === 'number' ? cfg.capaPosicaoY : 50}
                    apresentacao={(cfg.bannerTexto as string) || undefined}
                    aberto={statusHorario.aberto}
                    textoStatus={statusHorario.texto}
                    endereco={enderecoLoja}
                    redes={redesDaLoja(cfg)}
                />

                <div className="mt-6 px-6 sm:mx-auto sm:w-full sm:max-w-md text-center">
                    {mesaId && mesaInfo?.mesa && (
                        <p className="text-xl text-gray-600 dark:text-neutral-400">
                            Você está na <span className="font-bold text-gray-900 dark:text-white">{nomeMesa(mesaInfo.mesa.numero)}</span>
                        </p>
                    )}
                    {mesaId && (
                        <p className="mt-2 text-sm text-gray-500 dark:text-neutral-400">
                            Cada pessoa da mesa tem a sua própria comanda. Informe seu nome para o garçom saber de quem é o pedido.
                        </p>
                    )}
                </div>

                <div className="mt-6 px-6 w-full sm:mx-auto sm:max-w-md">
                    <div className="bg-white dark:bg-neutral-900 py-8 px-6 shadow rounded-lg sm:px-10 border border-transparent dark:border-neutral-800">
                        {mesaId && mesaInfo?.mesa?.capacidade > 0 && mesaInfo.pessoasNaMesa >= mesaInfo.mesa.capacidade ? (
                            // Mesa cheia: uma comanda por pessoa, até a capacidade
                            <div className="text-center">
                                <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg p-4">
                                    <p className="text-amber-800 dark:text-amber-400 font-medium">Esta mesa já está com todos os lugares ocupados.</p>
                                    <p className="text-amber-700 dark:text-amber-500 text-sm mt-1">Chame o garçom para abrir sua comanda.</p>
                                </div>
                            </div>
                        ) : (
                            <form className="mb-0 space-y-6" onSubmit={submitCheckin}>
                                <div>
                                    <label htmlFor="nome" className="block text-sm font-medium text-gray-700 dark:text-neutral-300">Seu Nome</label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <User className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="text"
                                            id="nome"
                                            required
                                            className="focus:ring-[var(--brand)] focus:border-[var(--brand)] block w-full pl-10 sm:text-sm border-gray-300 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white rounded-md py-3"
                                            placeholder="Ex: João Silva"
                                            value={checkinForm.nome}
                                            onChange={e => setCheckinForm({ ...checkinForm, nome: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="telefone" className="block text-sm font-medium text-gray-700 dark:text-neutral-300">Celular (WhatsApp)</label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Phone className="h-5 w-5 text-gray-400" />
                                        </div>
                                        <input
                                            type="tel"
                                            id="telefone"
                                            required
                                            className="focus:ring-[var(--brand)] focus:border-[var(--brand)] block w-full pl-10 sm:text-sm border-gray-300 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white rounded-md py-3"
                                            placeholder="(11) 99999-9999"
                                            value={checkinForm.telefone}
                                            onChange={e => setCheckinForm({ ...checkinForm, telefone: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={enviandoCheckin}
                                    className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-[var(--cor-botao)] hover:opacity-90 disabled:opacity-70 transition-all gap-2 items-center"
                                >
                                    {enviandoCheckin ? <Loader2 className="animate-spin h-5 w-5" /> : <>Abrir Comanda <ArrowRight className="h-5 w-5" /></>}
                                </button>
                            </form>
                        )}
                    </div>
                </div>

                <div className="absolute top-4 right-4 rounded-full bg-white/90 dark:bg-black/60">
                    <ThemeToggle onToggle={() => localStorage.setItem(CHAVE_TEMA_CLIENTE, '1')} />
                </div>
            </div>
        );
    }

    // ── Fase: catálogo (browsing + carrinho + checkout) ──
    if (carregandoCardapio) {
        return <div className="h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;
    }

    return (
        <div style={variaveisLoja} className="min-h-screen bg-gray-50 dark:bg-[#0e0e0e] pb-20 md:pb-0">
            {modoPreview && (
                <div className="bg-amber-100 text-amber-900 text-xs font-semibold text-center px-4 py-2">
                    Modo visualização — é assim que o cliente vê sua loja. Pedidos não são enviados.
                </div>
            )}
            {bannerOferta && <BarraOferta banner={bannerOferta} onCopiar={copiarCupom} />}

            <MenuLoja
                nomeLoja={nomeLoja}
                logoUrl={logoUrl}
                iniciais={iniciaisLoja}
                aberto={statusHorario.aberto}
                textoStatus={statusHorario.texto}
                tempoMedio={cfg.tempoMedioEntrega ? String(cfg.tempoMedioEntrega) : undefined}
                itensSacola={cartCount}
                totalSacola={cartTotal}
                onAbrirSacola={() => setShowCarrinho(true)}
                comandaPedidos={comanda?.pedidos?.length}
                onAbrirComanda={comanda ? abrirComanda : undefined}
                onAbrirContato={() => setShowContato(true)}
                linhaCelular={mostrarBuscaCelular ? campoBusca : undefined}
                botaoTema={<ThemeToggle onToggle={() => localStorage.setItem(CHAVE_TEMA_CLIENTE, '1')} />}
            />

            {!termoBusca && <HeroLoja
                modo={cfg.bannerModo === 'imagem' || (cfg.bannerModo === undefined && cfg.textoBanner === false) ? 'imagem' : 'texto'}
                banners={banners}
                ativo={bannerAtivo}
                onSelecionar={setBannerAtivo}
                titulo={(cfg.bannerTitulo as string) || nomeLoja}
                subtitulo={(cfg.bannerTexto as string) || subtituloHero}
                capaUrl={capaUrl}
                capaPosicaoY={typeof cfg.capaPosicaoY === 'number' ? cfg.capaPosicaoY : 50}
                chamada={chamadaHero}
                selos={destaques.avaliacao ? <SeloNota avaliacao={destaques.avaliacao} /> : undefined}
                produtosDestaque={(Array.isArray(cfg.bannerProdutos) ? cfg.bannerProdutos as string[] : []).map(id => porId.get(id)).filter(Boolean)}
                produtoPorId={(id) => porId.get(id)}
                onAbrirProduto={abrirModalAdicionais}
                onAdicionarProduto={adicionarRapido}
            />}

            {/* ── Categorias (fixo abaixo do menu): ícones no celular, pílulas + busca no computador ── */}
            <div id="cardapio" className={`sticky ${mostrarBuscaCelular ? 'top-[120px] scroll-mt-[120px]' : 'top-16 scroll-mt-16'} md:top-16 md:scroll-mt-16 z-20 bg-gray-50/95 dark:bg-[#0e0e0e]/95 backdrop-blur border-b border-gray-200 dark:border-white/10`}>
                <div className={`md:hidden flex overflow-x-auto scrollbar-hide gap-2 px-3 py-3 ${termoBusca ? 'hidden' : ''}`}>
                    {[{ id: TODAS, nome: 'Todos' }, ...cardapio].map(cat => {
                        const Icone = cat.id === TODAS ? LayoutGrid : iconeCategoria(cat.nome);
                        const ativa = activeCategory === cat.id;
                        return (
                            <button
                                key={cat.id}
                                onClick={() => setActiveCategory(cat.id)}
                                aria-pressed={ativa}
                                className="w-[76px] shrink-0 flex flex-col items-center gap-1.5 py-1"
                            >
                                <span className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${ativa
                                    ? 'bg-[var(--cor-categoria)] text-white shadow-md'
                                    : 'bg-white dark:bg-white/5 text-gray-600 dark:text-neutral-300 border border-gray-200 dark:border-white/10'}`}>
                                    <Icone className="w-6 h-6" />
                                </span>
                                <span className={`text-[11px] leading-tight text-center line-clamp-2 ${ativa ? 'font-bold text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]' : 'font-medium text-gray-600 dark:text-neutral-400'}`}>
                                    {cat.nome}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div className="hidden md:flex max-w-7xl mx-auto px-6 py-3 items-center gap-3">
                    <div className="flex overflow-x-auto gap-2 scrollbar-hide flex-1">
                        {[{ id: TODAS, nome: 'Todos' }, ...cardapio].map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveCategory(cat.id)}
                                className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-semibold transition-colors ${activeCategory === cat.id
                                    ? 'bg-[var(--cor-categoria)] text-white shadow-md'
                                    : 'bg-white dark:bg-white/5 text-gray-600 dark:text-neutral-300 border border-gray-200 dark:border-white/10 hover:border-[var(--cor-categoria)]'
                                    }`}
                            >
                                {cat.nome}
                            </button>
                        ))}
                    </div>
                    <div className="w-72 shrink-0">{campoBusca}</div>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-14">
                {/* Mais pedidos (cálculo automático) — ou destaques da casa enquanto não há vendas */}
                {vitrineDestaque.produtos.length > 0 && !termoBusca && activeCategory === TODAS && (
                    <section>
                        <TituloSecao sobretitulo="Os favoritos da casa" titulo={vitrineDestaque.titulo} />
                        <Carrossel>
                            {vitrineDestaque.produtos.map((prod: any, i: number) => (
                                <CardProduto
                                    key={prod.id}
                                    className="w-[calc((100%-0.75rem)/2)] sm:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)] shrink-0 snap-start"
                                    produto={prod}
                                    categoriaNome={prod.__categoriaNome}
                                    etiqueta={vitrineDestaque.porVendas && i < 3 ? 'Mais pedido' : undefined}
                                    quantidade={qtdNoCarrinho(prod.id)}
                                    acabouDeAdicionar={ultimoAdicionado?.id === prod.id ? ultimoAdicionado?.vez : undefined}
                                    onAbrir={() => abrirModalAdicionais(prod)}
                                    onAdicionar={() => adicionarRapido(prod)}
                                />
                            ))}
                        </Carrossel>
                    </section>
                )}

                {categoriasVisiveis.length === 0 && (
                    <div className="text-center py-16">
                        <Search className="w-10 h-10 text-gray-300 dark:text-neutral-700 mx-auto mb-3" />
                        <p className="text-gray-500 dark:text-neutral-400 text-sm">
                            {busca ? `Nenhum produto encontrado para "${busca}"` : 'Nenhum produto disponível no momento'}
                        </p>
                    </div>
                )}

                {categoriasVisiveis.map(cat => (
                    <section key={cat.id}>
                        <TituloSecao
                            sobretitulo={termoBusca ? 'Resultado da busca' : 'Cardápio'}
                            titulo={cat.nome}
                            lateral={<span className="text-xs text-gray-400 dark:text-neutral-500 shrink-0">{cat.produtos.length} {cat.produtos.length === 1 ? 'item' : 'itens'}</span>}
                        />
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5" /* 2 por linha no celular, igual ao carrossel */>
                            {cat.produtos.map((prod: any) => (
                                <CardProduto
                                    key={prod.id}
                                    produto={prod}
                                    quantidade={qtdNoCarrinho(prod.id)}
                                    acabouDeAdicionar={ultimoAdicionado?.id === prod.id ? ultimoAdicionado?.vez : undefined}
                                    onAbrir={() => abrirModalAdicionais(prod)}
                                    onAdicionar={() => adicionarRapido(prod)}
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </main>

            <MenuInferior
                ativo={abaMenu}
                onInicio={() => { fecharBuscaCelular(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                onCardapio={() => { fecharBuscaCelular(); document.getElementById('cardapio')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                onBuscar={focarBusca}
                onSacola={() => setShowCarrinho(true)}
                onComanda={abrirComanda}
                itensSacola={cartCount}
                pedidosComanda={comanda?.pedidos?.length ?? 0}
                temComanda={!!comanda}
            />

            {enviado && (
                <PedidoEnviado
                    itens={enviado}
                    mesa={nomeMesa(comanda?.mesaRelacao?.numero ?? mesaInfo?.mesa?.numero ?? comanda?.mesa)}
                    onFechar={fecharEnviado}
                    onAcompanhar={() => { fecharEnviado(); abrirComanda(); }}
                />
            )}

            {comanda && !modoDelivery && !modoPreview && comanda.tipoComanda !== 'delivery' && (
                <ChamarGarcom
                    chamando={comanda.chamandoGarcom === true}
                    contaPedida={comanda.contaPedida === true}
                    onChamar={async () => {
                        await clienteService.chamarGarcom(comanda.codigo);
                        setComanda((atual: any) => (atual ? { ...atual, chamandoGarcom: true } : atual));
                    }}
                />
            )}

            <PainelComanda
                onPedirConta={modoPreview || modoDelivery ? undefined : async (forma) => {
                    try {
                        await clienteService.pedirConta(comanda.codigo, forma);
                        setComanda((atual: any) => (atual ? { ...atual, chamandoGarcom: true, contaPedida: true } : atual));
                    } catch {
                        toast.error('Não foi possível pedir a conta. Chame o garçom.');
                    }
                }}
                aberto={showComanda}
                onFechar={() => setShowComanda(false)}
                comanda={comanda}
                carregando={carregandoComanda}
                onDividirConta={features.pagamentos_online ? () => { setShowComanda(false); setShowPaymentModal(true); } : undefined}
            />

            <PainelContato
                aberto={showContato}
                onFechar={() => setShowContato(false)}
                nomeLoja={nomeLoja}
                endereco={enderecoLoja}
                telefone={estabelecimento?.telefone}
                horarios={obterHorarios(cfg)}
                textoStatus={statusHorario.texto}
                statusAberto={statusHorario.aberto}
                redes={redesDaLoja(cfg)}
            />

            {/* rodapé (contato/horários) só na vitrine completa — não na busca nem com uma categoria escolhida */}
            {!termoBusca && activeCategory === TODAS && <RodapeLoja
                nomeLoja={nomeLoja}
                endereco={enderecoLoja}
                telefone={estabelecimento?.telefone}
                horarios={obterHorarios(cfg)}
                redes={redesDaLoja(cfg)}
            />}

            {/* Sacola: gaveta de baixo no celular, painel lateral no computador */}
            {showCarrinho && (
                <div className="fixed inset-0 z-40 bg-gray-900/60 flex flex-col justify-end lg:flex-row lg:justify-end" onClick={() => setShowCarrinho(false)}>
                    <div className="bg-white dark:bg-neutral-900 rounded-t-2xl lg:rounded-none max-h-[90vh] lg:max-h-none lg:h-full lg:w-[420px] flex flex-col shadow-xl animate-slide-up lg:animate-slide-in-right" onClick={e => e.stopPropagation()}>
                        <div className="p-4 border-b border-gray-100 dark:border-neutral-800 flex justify-between items-center">
                            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                                <ShoppingCart className="w-5 h-5 text-[var(--brand)]" />
                                Seu Pedido
                            </h2>
                            <button onClick={() => setShowCarrinho(false)} className="bg-gray-100 dark:bg-neutral-800 p-2 rounded-full">
                                <X className="w-5 h-5 text-gray-500 dark:text-neutral-400" />
                            </button>
                        </div>

                        <div className="overflow-y-auto p-4 flex-1 space-y-4">
                            <CartItemsList
                                carrinho={carrinho} comanda={comanda} formatBRL={formatBRL}
                                updateQuantity={updateQuantity} removeItem={removeItem}
                                onDividirConta={features.pagamentos_online ? () => setShowPaymentModal(true) : undefined}
                            />
                        </div>

                        <div className="p-4 border-t border-gray-100 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900 rounded-t-2xl lg:rounded-none">
                            <CartFooter
                                comanda={comanda} cupomInput={cupomInput} setCupomInput={setCupomInput}
                                cupomAplicado={cupomAplicado} setCupomAplicado={setCupomAplicado}
                                aplicarCupom={aplicarCupom} validandoCupom={validandoCupom}
                                mostrarCupom={features.relacionamento}
                                abaixoDoMinimo={abaixoDoMinimo} pedidoMinimo={pedidoMinimo} faltaParaMinimo={faltaParaMinimo}
                                cartTotal={cartTotal} formatBRL={formatBRL} enviarPedido={enviarPedido}
                                sending={sending} carrinho={carrinho} modoDelivery={modoDelivery}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Detalhe do produto: vídeo/foto + descrição + personalização */}
            {produtoModal && (
                <div
                    className="fixed inset-0 z-50 bg-gray-900/70 flex flex-col justify-end md:items-center md:justify-center md:p-6"
                    onClick={() => setProdutoModal(null)}
                >
                    <div
                        className="relative bg-white dark:bg-neutral-900 rounded-t-3xl md:rounded-3xl w-full md:max-w-4xl max-h-[92vh] md:max-h-[85vh] flex flex-col md:flex-row overflow-hidden shadow-2xl"
                        onClick={e => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setProdutoModal(null)}
                            aria-label="Fechar"
                            className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/40 backdrop-blur-md text-white flex items-center justify-center"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        {/* Mídia: vídeo vertical (9:16) no computador; faixa no celular */}
                        <div className="w-full md:w-[42%] shrink-0 bg-gray-100 dark:bg-neutral-800 h-56 sm:h-72 md:h-auto md:aspect-[9/16] md:max-h-[85vh]">
                            <ProdutoMidia produto={produtoModal} />
                        </div>

                        <div className="flex-1 min-h-0 flex flex-col">
                        <div className="overflow-y-auto p-5 md:p-7 flex-1 space-y-5">
                            <div>
                                {produtoModal.categoria?.nome && (
                                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)] mb-1">{produtoModal.categoria.nome}</span>
                                )}
                                <h2 className="font-loja uppercase text-3xl sm:text-4xl leading-none text-gray-900 dark:text-white pr-10">{produtoModal.nome}</h2>
                                <div className="flex items-baseline gap-2 mt-1">
                                    <span className="text-xl font-black text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]">{formatBRL(Number(produtoModal.precoPromocional || produtoModal.preco))}</span>
                                    {produtoModal.precoPromocional && (
                                        <span className="text-sm text-gray-400 line-through">{formatBRL(Number(produtoModal.preco))}</span>
                                    )}
                                </div>
                                {produtoModal.descricao && (
                                    <p className="text-sm text-gray-600 dark:text-neutral-400 leading-relaxed mt-3">{produtoModal.descricao}</p>
                                )}
                            </div>

                            {produtoModal.ingredientes?.length > 0 && (
                                <div>
                                    <h3 className="font-bold text-gray-800 dark:text-white mb-2">Ingredientes</h3>
                                    <p className="text-xs text-gray-400 dark:text-neutral-500 mb-2">Toque para remover algum ingrediente</p>
                                    <div className="flex flex-wrap gap-2">
                                        {produtoModal.ingredientes.map((ing: string) => {
                                            const removido = ingredientesRemovidosModal.includes(ing);
                                            return (
                                                <button
                                                    key={ing}
                                                    onClick={() => toggleIngredienteRemovido(ing)}
                                                    className={`px-3 py-1.5 rounded-full text-sm border transition-all ${removido
                                                        ? 'border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400 line-through'
                                                        : 'border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-gray-700 dark:text-neutral-300'
                                                        }`}
                                                >
                                                    {ing}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {(produtoModal.adicionalGrupos ?? []).map((grupo: any) => {
                                const selecionados = selecoes[grupo.id] ?? [];
                                return (
                                    <div key={grupo.id}>
                                        <div className="flex items-center gap-2 mb-2">
                                            <h3 className="font-bold text-gray-800 dark:text-white">{grupo.nome}</h3>
                                            {grupo.obrigatorio
                                                ? <span className="text-xs bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full font-medium">Obrigatório</span>
                                                : <span className="text-xs bg-gray-100 dark:bg-neutral-800 text-gray-500 dark:text-neutral-400 px-2 py-0.5 rounded-full">Opcional</span>}
                                            {grupo.maxSelecoes > 1 && (
                                                <span className="text-xs text-gray-400 dark:text-neutral-500">Até {grupo.maxSelecoes}</span>
                                            )}
                                        </div>
                                        <div className="space-y-2">
                                            {grupo.opcoes.map((opcao: any) => {
                                                const sel = selecionados.includes(opcao.id);
                                                return (
                                                    <button
                                                        key={opcao.id}
                                                        onClick={() => handleSelecionar(grupo.id, opcao.id, grupo.maxSelecoes)}
                                                        className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all ${sel ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-gray-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:border-gray-300 dark:hover:border-neutral-600'}`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${sel ? 'border-[var(--brand)] bg-[var(--brand)]' : 'border-gray-300 dark:border-neutral-600'}`}>
                                                                {sel && <div className="w-2.5 h-2.5 rounded-full bg-white" />}
                                                            </div>
                                                            <span className="font-medium text-gray-800 dark:text-white">{opcao.nome}</span>
                                                        </div>
                                                        {Number(opcao.preco) > 0 && (
                                                            <span className="text-[var(--brand)] font-bold text-sm">+{formatBRL(Number(opcao.preco))}</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            <div>
                                <h3 className="font-bold text-gray-800 dark:text-white mb-2">Observação</h3>
                                <textarea
                                    value={observacaoModal}
                                    onChange={e => setObservacaoModal(e.target.value)}
                                    placeholder="Ex: sem cebola, ponto da carne bem passado..."
                                    rows={2}
                                    className="w-full px-3 py-2 border border-gray-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white rounded-xl text-sm focus:ring-2 focus:ring-[var(--brand)]/30 focus:border-[var(--brand)] outline-none resize-none"
                                />
                            </div>
                        </div>

                        <div className="p-4 border-t border-gray-100 dark:border-neutral-800 bg-gray-50 dark:bg-neutral-900">
                            {(() => {
                                const totalAdic = (produtoModal.adicionalGrupos ?? []).flatMap((g: any) =>
                                    (selecoes[g.id] ?? []).map((id: string) => {
                                        const op = g.opcoes.find((o: any) => o.id === id);
                                        return Number(op?.preco ?? 0);
                                    })
                                ).reduce((s: number, v: number) => s + v, 0);
                                const precoBase = Number(produtoModal.precoPromocional || produtoModal.preco);
                                return (
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center bg-white dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl">
                                            <button onClick={() => setQuantidadeModal(q => Math.max(1, q - 1))} aria-label="Diminuir quantidade" className="w-10 h-12 flex items-center justify-center text-gray-600 dark:text-neutral-300">
                                                <Minus className="w-4 h-4" />
                                            </button>
                                            <span className="w-6 text-center font-bold text-gray-900 dark:text-white">{quantidadeModal}</span>
                                            <button onClick={() => setQuantidadeModal(q => Math.min(99, q + 1))} aria-label="Aumentar quantidade" className="w-10 h-12 flex items-center justify-center text-gray-600 dark:text-neutral-300">
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <button
                                            onClick={confirmarAdicionais}
                                            className="flex-1 h-12 bg-[var(--cor-botao)] text-white px-4 rounded-xl font-bold hover:opacity-90 transition active:scale-95 flex items-center justify-between gap-2"
                                        >
                                            <span>Adicionar</span>
                                            <span>{formatBRL((precoBase + totalAdic) * quantidadeModal)}</span>
                                        </button>
                                    </div>
                                );
                            })()}
                        </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Pagamento / Divisão de Conta (comanda de mesa/individual) */}
            {showPaymentModal && comanda && (
                <div className="fixed inset-0 z-50 bg-gray-900 bg-opacity-70 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-md p-6 animate-slide-up">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Como deseja pagar?</h2>
                            <button onClick={() => setShowPaymentModal(false)}><X className="text-gray-500 dark:text-neutral-400" /></button>
                        </div>

                        <div className="space-y-4 mb-6">
                            <label className={`flex items-center p-4 border rounded-xl cursor-pointer ${splitOption === 'integral' ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-gray-200 dark:border-neutral-700'}`}>
                                <input type="radio" name="split" value="integral" onChange={() => setSplitOption('integral')} checked={splitOption === 'integral'} className="w-5 h-5 text-[var(--brand)] mr-3" />
                                <div>
                                    <p className="font-bold text-gray-900 dark:text-white">Valor Integral</p>
                                    <p className="text-gray-500 dark:text-neutral-400 text-sm">Pagar a conta inteira</p>
                                </div>
                            </label>
                            <label className={`flex items-center p-4 border rounded-xl cursor-pointer ${splitOption === 'pessoas' ? 'border-[var(--brand)] bg-[var(--brand)]/10' : 'border-gray-200 dark:border-neutral-700'}`}>
                                <input type="radio" name="split" value="pessoas" onChange={() => setSplitOption('pessoas')} checked={splitOption === 'pessoas'} className="w-5 h-5 text-[var(--brand)] mr-3" />
                                <div className="flex-1">
                                    <p className="font-bold text-gray-900 dark:text-white">Dividir igualmente</p>
                                    <p className="text-gray-500 dark:text-neutral-400 text-sm">Dividir por quantidade de pessoas</p>
                                </div>
                            </label>
                        </div>

                        {splitOption === 'pessoas' && (
                            <div className="mb-6 bg-gray-50 dark:bg-neutral-800 p-4 rounded-xl flex items-center justify-between">
                                <span className="font-medium text-gray-700 dark:text-neutral-300">Número de pessoas</span>
                                <div className="flex items-center gap-4">
                                    <button onClick={() => setPeopleCount(Math.max(2, peopleCount - 1))} className="w-8 h-8 bg-white dark:bg-neutral-700 border border-gray-200 dark:border-neutral-600 rounded-full flex items-center justify-center font-bold text-gray-600 dark:text-neutral-300">-</button>
                                    <span className="font-bold text-xl dark:text-white">{peopleCount}</span>
                                    <button onClick={() => setPeopleCount(peopleCount + 1)} className="w-8 h-8 bg-[var(--brand)] rounded-full flex items-center justify-center font-bold text-white">+</button>
                                </div>
                            </div>
                        )}

                        <div className="pt-4 border-t border-gray-100 dark:border-neutral-800 flex items-center justify-between mb-6">
                            <span className="text-gray-600 dark:text-neutral-400 font-medium">Sua parte:</span>
                            <span className="text-3xl font-black text-green-600 dark:text-green-400">
                                {formatBRL(splitOption === 'pessoas' ? (Number(comanda.totalAcumulado) / peopleCount) : Number(comanda.totalAcumulado))}
                            </span>
                        </div>

                        <button onClick={handlePagarParcial} disabled={paymentLoading} className="w-full bg-[var(--brand)] text-white font-bold py-4 rounded-xl shadow-lg hover:opacity-90 transition disabled:opacity-70">
                            {paymentLoading ? 'Processando...' : 'Pagar via PIX'}
                        </button>
                    </div>
                </div>
            )}

            {/* Modal de Avaliação */}
            {showRatingModal && (
                <div className="fixed inset-0 z-50 bg-gray-900 bg-opacity-70 flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-md p-6 text-center animate-slide-up">
                        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 bg-[var(--brand)]/10">
                            <CheckCircle className="w-8 h-8 text-[var(--brand)]" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Pagamento Registrado!</h2>
                        <p className="text-gray-500 dark:text-neutral-400 mb-8">Como foi sua experiência com a gente hoje?</p>

                        <div className="space-y-6 text-left mb-8">
                            <div>
                                <p className="font-medium text-gray-700 dark:text-neutral-300 mb-2 text-center">Atendimento</p>
                                <div className="flex justify-center gap-2">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button key={star} onClick={() => setRatingAtm(star)} className="focus:outline-none transition-transform hover:scale-110 active:scale-95">
                                            <Star className={`w-10 h-10 ${ratingAtm >= star ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 dark:text-neutral-700'}`} />
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <p className="font-medium text-gray-700 dark:text-neutral-300 mb-2 text-center">Comida / Qualidade</p>
                                <div className="flex justify-center gap-2">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button key={star} onClick={() => setRatingFood(star)} className="focus:outline-none transition-transform hover:scale-110 active:scale-95">
                                            <Star className={`w-10 h-10 ${ratingFood >= star ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 dark:text-neutral-700'}`} />
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <p className="font-medium text-gray-700 dark:text-neutral-300 mb-2">Comentários (Opcional)</p>
                                <textarea
                                    className="w-full border border-gray-300 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white rounded-xl p-3 focus:ring-2 focus:ring-[var(--brand)]/40 focus:outline-none"
                                    rows={3}
                                    placeholder="O que você mais gostou?"
                                    value={comentario}
                                    onChange={(e) => setComentario(e.target.value)}
                                ></textarea>
                            </div>
                        </div>

                        <button onClick={handleAvaliar} disabled={ratingAtm === 0 || ratingFood === 0} className="w-full bg-gray-900 dark:bg-neutral-700 text-white font-bold py-4 rounded-xl disabled:opacity-50 transition active:scale-95">
                            Enviar Avaliação
                        </button>
                        <button onClick={() => setShowRatingModal(false)} className="w-full text-gray-500 dark:text-neutral-400 font-medium py-3 mt-2 hover:text-gray-800 dark:hover:text-neutral-200">
                            Pular
                        </button>
                    </div>
                </div>
            )}

        </div>
    );
}

function CartItemsList({ carrinho, comanda, formatBRL, updateQuantity, removeItem, onDividirConta }: {
    carrinho: any[]; comanda: any; formatBRL: (v: number) => string;
    updateQuantity: (produtoId: string, delta: number) => void; removeItem: (produtoId: string) => void;
    onDividirConta?: () => void;
}) {
    return (
        <>
            {carrinho.length === 0 ? (
                <div className="text-center py-10 text-gray-400 dark:text-neutral-500">Sua sacola está vazia</div>
            ) : (
                carrinho.map((item, idx) => (
                    <div key={`${item.produtoId}-${idx}`} className="flex justify-between items-center">
                        <div className="flex-1 min-w-0">
                            <p className="font-bold text-gray-800 dark:text-white">{item.produto.nome}</p>
                            {item.adicionaisLabels?.length > 0 && (
                                <p className="text-gray-400 dark:text-neutral-500 text-xs mt-0.5 leading-snug">
                                    {item.adicionaisLabels.join(' · ')}
                                </p>
                            )}
                            {item.ingredientesRemovidos?.length > 0 && (
                                <p className="text-red-400 dark:text-red-400/80 text-xs mt-0.5 leading-snug">
                                    Sem: {item.ingredientesRemovidos.join(', ')}
                                </p>
                            )}
                            {item.observacoes && (
                                <p className="text-gray-400 dark:text-neutral-500 text-xs italic mt-0.5 leading-snug">
                                    &quot;{item.observacoes}&quot;
                                </p>
                            )}
                            <p className="text-[var(--brand)] text-sm font-medium mt-0.5">
                                {formatBRL((Number(item.produto.precoPromocional || item.produto.preco) + (item.adicionaisTotal ?? 0)) * item.quantidade)}
                            </p>
                        </div>
                        <div className="flex items-center gap-3 bg-gray-50 dark:bg-neutral-800 rounded-lg p-1">
                            <button
                                onClick={() => item.quantidade > 1 ? updateQuantity(item.produtoId, -1) : removeItem(item.produtoId)}
                                className="w-8 h-8 flex items-center justify-center bg-white dark:bg-neutral-700 rounded shadow-sm text-gray-600 dark:text-neutral-300 font-bold"
                            >
                                <Minus className="w-4 h-4" />
                            </button>
                            <span className="font-bold w-4 text-center dark:text-white">{item.quantidade}</span>
                            <button
                                onClick={() => updateQuantity(item.produtoId, 1)}
                                className="w-8 h-8 flex items-center justify-center bg-white dark:bg-neutral-700 rounded shadow-sm text-[var(--brand)] font-bold"
                            >
                                <Plus className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                ))
            )}

        </>
    );
}

function CartFooter({
    comanda, cupomInput, setCupomInput, cupomAplicado, setCupomAplicado, aplicarCupom, validandoCupom, mostrarCupom,
    abaixoDoMinimo, pedidoMinimo, faltaParaMinimo, cartTotal, formatBRL, enviarPedido, sending, carrinho, modoDelivery,
}: {
    comanda: any; cupomInput: string; setCupomInput: (v: string) => void;
    cupomAplicado: { codigo: string; desconto: number; mensagem: string } | null;
    setCupomAplicado: (v: { codigo: string; desconto: number; mensagem: string } | null) => void;
    aplicarCupom: () => void; validandoCupom: boolean; mostrarCupom: boolean;
    abaixoDoMinimo: boolean; pedidoMinimo: number | null; faltaParaMinimo: number;
    cartTotal: number; formatBRL: (v: number) => string; enviarPedido: () => void;
    sending: boolean; carrinho: any[]; modoDelivery: boolean;
}) {
    return (
        <>
            {/* Cupom (apenas quando já existe comanda: mesa/individual e módulo de relacionamento ligado) */}
            {comanda && mostrarCupom && (
                !cupomAplicado ? (
                    <div className="flex gap-2 mb-3">
                        <input
                            value={cupomInput}
                            onChange={e => setCupomInput(e.target.value.toUpperCase())}
                            onKeyDown={e => e.key === 'Enter' && aplicarCupom()}
                            placeholder="Código do cupom"
                            className="flex-1 px-3 py-2 border border-gray-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-[var(--brand)]/30 focus:border-[var(--brand)] outline-none bg-white"
                        />
                        <button
                            onClick={aplicarCupom}
                            disabled={validandoCupom || !cupomInput.trim()}
                            className="px-4 py-2 bg-[var(--brand)] text-white text-sm font-semibold rounded-lg hover:opacity-90 disabled:opacity-50 transition-colors"
                        >
                            {validandoCupom ? '...' : 'Aplicar'}
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center justify-between mb-3 bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-xl px-3 py-2">
                        <div>
                            <p className="text-xs font-bold text-green-700 dark:text-green-400">🎟️ {cupomAplicado.codigo}</p>
                            <p className="text-xs text-green-600 dark:text-green-500">{cupomAplicado.mensagem}</p>
                        </div>
                        <button onClick={() => { setCupomAplicado(null); setCupomInput(''); }} className="text-green-400 hover:text-green-700 text-sm font-bold">✕</button>
                    </div>
                )
            )}

            {abaixoDoMinimo && (
                <div className="mb-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3 flex items-start gap-2">
                    <p className="text-amber-700 dark:text-amber-400 text-sm leading-snug">
                        Pedido mínimo: <strong>{formatBRL(pedidoMinimo!)}</strong>
                        <br />
                        <span className="text-amber-600 dark:text-amber-500">Faltam <strong>{formatBRL(faltaParaMinimo)}</strong> para continuar</span>
                    </p>
                </div>
            )}
            {cupomAplicado && (
                <>
                    <div className="flex justify-between items-center mb-1 text-sm">
                        <span className="text-gray-500 dark:text-neutral-400">Subtotal</span>
                        <span className="text-gray-500 dark:text-neutral-400">{formatBRL(cartTotal)}</span>
                    </div>
                    <div className="flex justify-between items-center mb-2 text-sm">
                        <span className="text-green-600 dark:text-green-400 font-medium">Desconto</span>
                        <span className="text-green-600 dark:text-green-400 font-medium">- {formatBRL(cupomAplicado.desconto)}</span>
                    </div>
                </>
            )}
            <div className="flex justify-between items-center mb-4">
                <span className="font-medium text-gray-600 dark:text-neutral-400">Total do Pedido</span>
                <span className="font-bold text-xl text-gray-900 dark:text-white">
                    {formatBRL(Math.max(0, cartTotal - (cupomAplicado?.desconto ?? 0)))}
                </span>
            </div>
            <button
                onClick={enviarPedido}
                disabled={sending || carrinho.length === 0 || abaixoDoMinimo}
                className="w-full bg-[var(--cor-botao)] text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:opacity-90 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-transform active:scale-95"
            >
                {sending ? (
                    <>Enviando... <Loader2 className="animate-spin" /></>
                ) : modoDelivery ? (
                    <>Ir para Entrega <ArrowRight className="w-5 h-5" /></>
                ) : (
                    <>Confirmar Pedido <CheckCircle className="w-6 h-6" /></>
                )}
            </button>
        </>
    );
}
