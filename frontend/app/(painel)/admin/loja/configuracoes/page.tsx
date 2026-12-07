'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['loja', 'negocio', 'endereco', 'operacao']}
            titulo="Configurações da loja"
            descricao="Visual da loja, dados do negócio, endereço e operação (atendimento, horários e pagamento)."
        />
    );
}
