'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['loja']}
            titulo="Identidade da loja"
            descricao="Logo, foto de capa, cor da marca e banners — como sua loja aparece para o cliente."
        />
    );
}
