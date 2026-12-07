'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['loja', 'operacao']}
            titulo="Configurações da loja"
            descricao="Identidade visual (logo, capa, cor e banners) e operação (atendimento, horários, pedido mínimo e pagamento)."
        />
    );
}
