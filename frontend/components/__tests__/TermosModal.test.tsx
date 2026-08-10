import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TermosModal from '../TermosModal';

describe('TermosModal', () => {
    it('não renderiza nada quando isOpen é false @spec:AC-011 @spec:AC-012', () => {
        const { container } = render(<TermosModal isOpen={false} onClose={vi.fn()} />);
        expect(container).toBeEmptyDOMElement();
    });

    it('mostra o texto dos termos quando isOpen é true @spec:AC-011 @spec:AC-012', () => {
        render(<TermosModal isOpen={true} onClose={vi.fn()} />);
        expect(screen.getByText(/Bem-vindo à DINE Gestão Gastronômica/i)).toBeInTheDocument();
        expect(screen.getAllByText(/LGPD/i).length).toBeGreaterThan(0);
    });

    it('chama onClose ao clicar no botão de fechar @spec:AC-013', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        render(<TermosModal isOpen={true} onClose={onClose} />);

        await user.click(screen.getByRole('button', { name: /fechar/i }));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('chama onClose ao clicar fora do conteúdo (no overlay) @spec:AC-013', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        render(<TermosModal isOpen={true} onClose={onClose} />);

        await user.click(screen.getByRole('dialog'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('NÃO chama onClose ao clicar dentro do conteúdo do modal @spec:AC-013', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        render(<TermosModal isOpen={true} onClose={onClose} />);

        await user.click(screen.getByText(/1\. Introdução/i));

        expect(onClose).not.toHaveBeenCalled();
    });
});
