import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CampanhasPage from '../page';

vi.mock('../../automacoes/page', () => ({
    default: () => <div data-testid="conteudo-automacoes">Conteúdo de Automações</div>,
}));

vi.mock('../../banners/page', () => ({
    default: () => <div data-testid="conteudo-banners">Conteúdo de Banners</div>,
}));

describe('Campanhas — abas de Automações e Banners', () => {
    it('mostra a aba Automações por padrão @spec:AC-032', () => {
        render(<CampanhasPage />);
        expect(screen.getByTestId('conteudo-automacoes')).toBeInTheDocument();
    });

    it('troca pra aba Banners ao clicar @spec:AC-033', async () => {
        const user = userEvent.setup();
        render(<CampanhasPage />);

        await user.click(screen.getByRole('button', { name: /banners/i }));

        expect(screen.getByTestId('conteudo-banners')).toBeInTheDocument();
        expect(screen.queryByTestId('conteudo-automacoes')).not.toBeInTheDocument();
    });
});
