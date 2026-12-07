'use client';

import { ConfiguracoesEstabelecimento } from '@/components/painel/ConfiguracoesEstabelecimento';

export default function Page() {
    return (
        <ConfiguracoesEstabelecimento
            abas={['responsavel']}
            titulo="Minha conta"
            descricao="Seus dados de acesso: nome, e-mail e senha. Os dados da loja ficam em Minha Loja > Configurações."
        />
    );
}
