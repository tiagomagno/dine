'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['negocio', 'endereco', 'responsavel']}
            titulo="Configurações"
            descricao="Dados da empresa, endereço e responsável pela conta."
        />
    );
}
