import api from '@/lib/api';

// Cliente usa endpoints públicos, então removemos o token se necessário ou mantemos se o cliente tiver login opcional
// Por enquanto api.ts manda token se tiver localStorage, mas o cliente pode ser anônimo
// O backend aceita requests públicos para essas rotas

export const clienteService = {
    resolverLoja: async (slug: string) => {
        const response = await api.get(`/cardapio/loja/${slug}`);
        return response.data as { id: string; nome: string; telefone: string | null; endereco?: string | null; cidade?: string | null; estado?: string | null; configuracoes: Record<string, unknown> };
    },

    /** "Mais pedidos" (ids) e selo de nota (null abaixo de 5 avaliações) */
    destaquesLoja: async (slug: string) => {
        const response = await api.get(`/cardapio/loja/${slug}/destaques`);
        return response.data as { maisPedidos: string[]; avaliacao: { media: number; total: number } | null };
    },

    listarBanners: async (slug: string) => {
        const response = await api.get(`/cardapio/loja/${slug}/banners`);
        return response.data as Array<{ id: string; imagemUrl: string; titulo?: string; subtitulo?: string; cupomCodigo?: string; linkUrl?: string }>;
    },

    escanearMesa: async (estabelecimentoId: string, mesaId: string) => {
        const response = await api.get(`/cliente/mesa/${estabelecimentoId}/${mesaId}`);
        return response.data;
    },

    criarComanda: async (dados: any) => {
        const response = await api.post('/cliente/comandas', dados);
        return response.data;
    },

    visualizarCardapio: async (estabelecimentoId: string): Promise<{ categorias: any[]; pedidoMinimo: number | null }> => {
        const response = await api.get(`/cliente/cardapio/${estabelecimentoId}`);
        return response.data;
    },

    criarPedido: async (dados: { comandaId: string; itens: any[]; observacoes?: string; cupomCodigo?: string }) => {
        const response = await api.post('/cliente/pedidos', dados);
        return response.data;
    },

    validarCupom: async (dados: { codigo: string; estabelecimentoId: string; total: number; taxaEntrega?: number }) => {
        const response = await api.post('/cupons/validar', dados);
        return response.data as { valido: boolean; cupomId: string; desconto: number; tipo: string; mensagem: string };
    },

    chamarGarcom: async (codigo: string) => {
        const response = await api.post(`/cliente/comandas/${codigo}/chamar-garcom`);
        return response.data as { chamandoGarcom: boolean };
    },

    pedirConta: async (codigo: string, formaPagamento: string) => {
        const response = await api.post(`/cliente/comandas/${codigo}/pedir-conta`, { formaPagamento });
        return response.data as { contaPedida: boolean };
    },

    obterComanda: async (codigo: string) => {
        const response = await api.get(`/cliente/comandas/${codigo}`);
        return response.data;
    }
};
