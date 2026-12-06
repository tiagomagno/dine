import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PainelSidebar from '../PainelSidebar';
import { DEFAULT_FEATURES, type FeatureKey } from '@/lib/features';

// Estrutura completa do menu: todos os módulos opcionais ligados.
const TODOS_LIGADOS = Object.fromEntries(
    Object.keys(DEFAULT_FEATURES).map((k) => [k, true]),
) as Record<FeatureKey, boolean>;

vi.mock('next/navigation', () => ({
    usePathname: () => '/admin/dashboard',
}));

function createLocalStorageMock() {
    let store: Record<string, string> = {};
    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
            store[key] = value;
        },
        removeItem: (key: string) => {
            delete store[key];
        },
        clear: () => {
            store = {};
        },
    };
}

describe('PainelSidebar — seções do menu', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    });

    it('mostra as seções: Minha Loja, Vendas, Produção, Relacionamento, Gestão (+ Dashboard solto no topo) @spec:AC-026', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.getByText('Visão geral')).toBeInTheDocument();
        expect(screen.getByText('Minha Loja')).toBeInTheDocument();
        expect(screen.getByText('Vendas')).toBeInTheDocument();
        expect(screen.getByText('Produção')).toBeInTheDocument();
        expect(screen.getByText('Relacionamento')).toBeInTheDocument();
        expect(screen.getByText('Gestão')).toBeInTheDocument();

        // seções antigas não existem mais
        expect(screen.queryByText('Estabelecimento')).not.toBeInTheDocument();
        expect(screen.queryByText('Operação')).not.toBeInTheDocument();
        expect(screen.queryByText('Recepção')).not.toBeInTheDocument();
        expect(screen.queryByText('Marketing')).not.toBeInTheDocument();
        expect(screen.queryByText('Sistema')).not.toBeInTheDocument();
    });

    it('agrupa Minha Loja com Visualizar loja, Cardápio, Identidade e Configurações da loja', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.getByText('Visualizar loja').closest('a')).toHaveAttribute('href', '/admin/loja');
        expect(screen.getByText('Cardápio').closest('a')).toHaveAttribute('href', '/admin/produtos');
        expect(screen.getByText('Identidade').closest('a')).toHaveAttribute('href', '/admin/loja/identidade');
        expect(screen.getByText('Configurações da loja').closest('a')).toHaveAttribute('href', '/admin/loja/configuracoes');
    });

    it('agrupa Vendas com Pedidos, Mesas e QR Code, Reservas, Fila de Espera e Garçom @spec:AC-026', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.getByText('Pedidos')).toBeInTheDocument();
        expect(screen.getByText('Mesas e QR Code')).toBeInTheDocument();
        expect(screen.getByText('Reservas')).toBeInTheDocument();
        expect(screen.getByText('Fila de Espera')).toBeInTheDocument();
        expect(screen.getByText('Garçom')).toBeInTheDocument();
    });

    it('agrupa Produção com Cozinha, Bar, Sobremesas e Expedição @spec:AC-026', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.getByText('Cozinha')).toBeInTheDocument();
        expect(screen.getByText('Bar')).toBeInTheDocument();
        expect(screen.getByText('Sobremesas')).toBeInTheDocument();
        expect(screen.getByText('Expedição')).toBeInTheDocument();
    });

    it('agrupa Gestão com Relatórios, Estabelecimentos, Usuários, Caixa, Pagamentos e Configurações @spec:AC-026', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.getByText('Relatórios')).toBeInTheDocument();
        expect(screen.getByText('Estabelecimentos')).toBeInTheDocument();
        expect(screen.getByText('Usuários')).toBeInTheDocument();
        expect(screen.getByText('Caixa')).toBeInTheDocument();
        expect(screen.getByText('Pagamentos')).toBeInTheDocument();
        expect(screen.getByText('Configurações')).toBeInTheDocument();
    });

    it('não existe item de menu "Produtos" — os produtos ficam em Minha Loja > Cardápio (rota /admin/produtos) @spec:AC-027', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.queryByText('Produtos')).not.toBeInTheDocument();
        expect(screen.queryByText('Cardápio Online')).not.toBeInTheDocument();
        expect(screen.getByText('Cardápio').closest('a')).toHaveAttribute('href', '/admin/produtos');
    });

    it('Área de Entrega, Canais de Venda, Automações e Banners não aparecem mais como itens de menu próprios', () => {
        render(<PainelSidebar features={TODOS_LIGADOS} />);

        expect(screen.queryByText('Área de Entrega')).not.toBeInTheDocument();
        expect(screen.queryByText('Canais de Venda')).not.toBeInTheDocument();
        expect(screen.queryByText('Automações')).not.toBeInTheDocument();
        expect(screen.queryByText('Banners')).not.toBeInTheDocument();
        expect(screen.getByText('Campanhas')).toBeInTheDocument();
    });

    it('no lançamento (flags padrão) esconde delivery, relacionamento, pagamentos online e multi-loja, mantendo o núcleo', () => {
        render(<PainelSidebar />);

        // núcleo sempre visível
        for (const item of ['Visualizar loja', 'Cardápio', 'Identidade', 'Configurações da loja', 'Pedidos', 'Mesas e QR Code', 'Garçom', 'Cozinha', 'Bar', 'Caixa', 'Usuários', 'Relatórios', 'Configurações']) {
            expect(screen.getByText(item)).toBeInTheDocument();
        }
        // opcionais ligados por padrão
        expect(screen.getByText('Reservas')).toBeInTheDocument();
        expect(screen.getByText('Fila de Espera')).toBeInTheDocument();
        // opcionais desligados por padrão
        for (const item of ['Expedição', 'Clientes (CRM)', 'Cupons', 'Campanhas', 'Avaliações', 'Pagamentos', 'Estabelecimentos']) {
            expect(screen.queryByText(item)).not.toBeInTheDocument();
        }
        expect(screen.queryByText('Relacionamento')).not.toBeInTheDocument();
    });
});
