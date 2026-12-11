import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PedidoEnviado } from '../loja/PedidoEnviado';

describe('PedidoEnviado', () => {
    it('mostra o que foi pedido e só fecha por ação do cliente', () => {
        const onAcompanhar = vi.fn();
        const onFechar = vi.fn();
        render(<PedidoEnviado
            mesa="Mesa 1"
            itens={[{ quantidade: 2, produto: { nome: 'Chope' }, observacoes: 'sem colarinho' }]}
            onAcompanhar={onAcompanhar}
            onFechar={onFechar}
        />);

        expect(screen.getByRole('dialog').textContent).toContain('Pedido enviado!');
        expect(screen.getByRole('dialog').textContent).toContain('2x Chope');
        expect(screen.getByText('sem colarinho')).toBeTruthy();
        fireEvent.click(screen.getByText('Acompanhar pedido'));
        expect(onAcompanhar).toHaveBeenCalled();
        expect(onFechar).not.toHaveBeenCalled();
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(onFechar).toHaveBeenCalled();
    });
});
