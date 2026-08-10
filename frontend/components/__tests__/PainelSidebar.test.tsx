import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import PainelSidebar from '../PainelSidebar';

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

describe('PainelSidebar — reorganização em 5 seções', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    });

    it('mostra as 5 seções: Vendas, Produção, Relacionamento, Gestão (+ Dashboard solto no topo) @spec:AC-026', () => {
        render(<PainelSidebar />);

        expect(screen.getByText('Visão geral')).toBeInTheDocument();
        expect(screen.getByText('Vendas')).toBeInTheDocument();
        expect(screen.getByText('Produção')).toBeInTheDocument();
        expect(screen.getByText('Relacionamento')).toBeInTheDocument();
        expect(screen.getByText('Gestão')).toBeInTheDocument();

        // seções antigas não existem mais
        expect(screen.queryByText('Cardápio')).not.toBeInTheDocument();
        expect(screen.queryByText('Estabelecimento')).not.toBeInTheDocument();
        expect(screen.queryByText('Operação')).not.toBeInTheDocument();
        expect(screen.queryByText('Recepção')).not.toBeInTheDocument();
        expect(screen.queryByText('Marketing')).not.toBeInTheDocument();
        expect(screen.queryByText('Sistema')).not.toBeInTheDocument();
    });

    it('agrupa Vendas com Pedidos, Cardápio Online, Mesas e QR Code, Reservas, Fila de Espera e Garçom @spec:AC-026', () => {
        render(<PainelSidebar />);

        expect(screen.getByText('Pedidos')).toBeInTheDocument();
        expect(screen.getByText('Cardápio Online')).toBeInTheDocument();
        expect(screen.getByText('Mesas e QR Code')).toBeInTheDocument();
        expect(screen.getByText('Reservas')).toBeInTheDocument();
        expect(screen.getByText('Fila de Espera')).toBeInTheDocument();
        expect(screen.getByText('Garçom')).toBeInTheDocument();
    });

    it('agrupa Produção com Cozinha, Bar, Sobremesas e Expedição @spec:AC-026', () => {
        render(<PainelSidebar />);

        expect(screen.getByText('Cozinha')).toBeInTheDocument();
        expect(screen.getByText('Bar')).toBeInTheDocument();
        expect(screen.getByText('Sobremesas')).toBeInTheDocument();
        expect(screen.getByText('Expedição')).toBeInTheDocument();
    });

    it('agrupa Gestão com Relatórios, Estabelecimentos, Usuários, Caixa, Pagamentos e Configurações @spec:AC-026', () => {
        render(<PainelSidebar />);

        expect(screen.getByText('Relatórios')).toBeInTheDocument();
        expect(screen.getByText('Estabelecimentos')).toBeInTheDocument();
        expect(screen.getByText('Usuários')).toBeInTheDocument();
        expect(screen.getByText('Caixa')).toBeInTheDocument();
        expect(screen.getByText('Pagamentos')).toBeInTheDocument();
        expect(screen.getByText('Configurações')).toBeInTheDocument();
    });

    it('não existe mais item de menu "Produtos" — só "Cardápio Online" (mesma rota /admin/produtos) @spec:AC-027', () => {
        render(<PainelSidebar />);

        expect(screen.queryByText('Produtos')).not.toBeInTheDocument();
        const link = screen.getByText('Cardápio Online').closest('a');
        expect(link).toHaveAttribute('href', '/admin/produtos');
    });

    it('Área de Entrega, Canais de Venda, Automações e Banners não aparecem mais como itens de menu próprios', () => {
        render(<PainelSidebar />);

        expect(screen.queryByText('Área de Entrega')).not.toBeInTheDocument();
        expect(screen.queryByText('Canais de Venda')).not.toBeInTheDocument();
        expect(screen.queryByText('Automações')).not.toBeInTheDocument();
        expect(screen.queryByText('Banners')).not.toBeInTheDocument();
        expect(screen.getByText('Campanhas')).toBeInTheDocument();
    });
});
