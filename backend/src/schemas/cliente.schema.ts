import { z } from 'zod';

// ---------- Schemas existentes (mantidos) ----------

export const escanearQRCodeSchema = z.object({
    params: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
        mesaId: z.string().uuid('ID da mesa inválido'),
    }),
});

export const criarComandaClienteSchema = z.object({
    body: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
        mesaId: z.string().uuid().optional(),
        tipoComanda: z.enum(['mesa', 'individual', 'delivery'], {
            errorMap: () => ({ message: 'Tipo de comanda inválido' }),
        }),
        // Quem pede fica identificado (o garçom chama pelo nome; evita pedido anônimo)
        nomeCliente: z.string().trim().min(2, 'Informe seu nome').max(60),
        telefoneCliente: z.string().trim().refine(
            (v) => v.replace(/\D/g, '').length >= 10,
            'Informe um celular com DDD'
        ),
        emailCliente: z.string().email('Email inválido').optional().or(z.literal('')),
        formaPagamento: z.enum(['imediato', 'final']).optional(),
        // Delivery
        clienteId: z.string().uuid().optional(),
        enderecoEntregaId: z.string().uuid().optional(),
        taxaEntrega: z.number().min(0).optional(),
    }),
});

export const visualizarCardapioSchema = z.object({
    params: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
    }),
});

export const criarPedidoClienteSchema = z.object({
    body: z.object({
        comandaId: z.string().uuid('ID da comanda inválido'),
        itens: z.array(
            z.object({
                produtoId: z.string().uuid('ID do produto inválido'),
                quantidade: z.number().int().positive('Quantidade deve ser maior que zero'),
                observacoes: z.string().optional(),
                adicionaisIds: z.array(z.string().uuid()).optional(),
                ingredientesRemovidos: z.array(z.string()).optional(),
            })
        ).min(1, 'É necessário pelo menos um item no pedido'),
        observacoes: z.string().optional(),
    }),
});

export const visualizarComandaSchema = z.object({
    params: z.object({
        codigo: z.string().min(1, 'Código é obrigatório'),
    }),
});

// ---------- Novos schemas de Delivery ----------

export const registrarClienteSchema = z.object({
    body: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
        nome: z.string().min(2, 'Nome é obrigatório'),
        telefone: z.string().min(10, 'Telefone é obrigatório'),
        email: z.string().email('Email inválido').optional().or(z.literal('')),
        senha: z.string().min(6, 'Senha mínima 6 caracteres').optional().or(z.literal('')),
        cpf: z.string().optional(),
    }),
});

export const loginClienteDeliverySchema = z.object({
    body: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
        telefone: z.string().min(10, 'Telefone é obrigatório'),
        senha: z.string().optional(),
    }),
});

export const criarEnderecoClienteSchema = z.object({
    body: z.object({
        // clienteId é ignorado se enviado — o endereço é sempre criado para o
        // cliente autenticado na sessão (clienteAuthMiddleware), nunca para um
        // clienteId arbitrário vindo do body.
        clienteId: z.string().uuid('ID do cliente inválido').optional(),
        cep: z.string().min(8, 'CEP inválido'),
        logradouro: z.string().min(2, 'Logradouro é obrigatório'),
        numero: z.string().min(1, 'Número é obrigatório'),
        complemento: z.string().optional(),
        bairro: z.string().min(1, 'Bairro é obrigatório'),
        cidade: z.string().min(1, 'Cidade é obrigatória'),
        estado: z.string().min(2, 'Estado é obrigatório'),
        referencia: z.string().optional(),
        padrao: z.boolean().optional(),
    }),
});

export const iniciarPedidoDeliverySchema = z.object({
    body: z.object({
        estabelecimentoId: z.string().uuid('ID do estabelecimento inválido'),
        cliente: z.object({
            nome: z.string().min(2, 'Nome é obrigatório'),
            telefone: z.string().min(10, 'Telefone é obrigatório'),
            email: z.string().email().optional().or(z.literal('')),
            senha: z.string().optional(),
        }),
        enderecoId: z.string().uuid('ID do endereço inválido').optional(),
        endereco: z.object({
            cep: z.string().min(8, 'CEP inválido'),
            logradouro: z.string().min(2, 'Logradouro é obrigatório'),
            numero: z.string().min(1, 'Número é obrigatório'),
            complemento: z.string().optional(),
            bairro: z.string().min(1, 'Bairro é obrigatório'),
            cidade: z.string().min(1, 'Cidade é obrigatória'),
            estado: z.string().min(2, 'Estado é obrigatório'),
            referencia: z.string().optional(),
        }).optional(),
        itens: z.array(
            z.object({
                produtoId: z.string().uuid('ID do produto inválido'),
                quantidade: z.number().int().positive(),
                observacoes: z.string().optional(),
                adicionaisIds: z.array(z.string().uuid()).optional(),
                ingredientesRemovidos: z.array(z.string()).optional(),
            })
        ).min(1, 'É necessário pelo menos um item no pedido'),
        observacoes: z.string().optional(),
        formaPagamento: z.enum(['imediato', 'final']).optional(),
        taxaEntrega: z.number().min(0).optional(),
        metodoPagamento: z.enum(['pix', 'dinheiro', 'cartao_credito', 'cartao_debito']).optional(),
        cupomCodigo: z.string().optional(),
        modalidadeEntrega: z.enum(['delivery', 'retirada']).optional(),
        agendadoPara: z.string().datetime().optional(),
    }).refine(
        (data) => data.modalidadeEntrega === 'retirada' || data.enderecoId || data.endereco,
        { message: 'Informe um endereço ou selecione um endereço salvo', path: ['endereco'] }
    ),
});

export const iniciarPagamentoSchema = z.object({
    body: z.object({
        comandaCodigo: z.string().min(1, 'Código da comanda é obrigatório'),
        pedidoId: z.string().uuid('ID do pedido inválido').optional(),
        metodo: z.enum(['pix', 'cartao'], {
            errorMap: () => ({ message: 'Método deve ser pix ou cartao' }),
        }),
    }),
});

export const buscarClienteSchema = z.object({
    params: z.object({
        id: z.string().uuid('ID do cliente inválido'),
    }),
});

export const listarEnderecosClienteSchema = z.object({
    params: z.object({
        clienteId: z.string().uuid('ID do cliente inválido'),
    }),
});
