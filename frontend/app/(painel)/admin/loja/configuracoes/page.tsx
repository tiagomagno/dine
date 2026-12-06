'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['operacao']}
            titulo="Configurações da loja"
            descricao="Formas de atendimento, horários, pedido mínimo e formas de pagamento."
        />
    );
}
