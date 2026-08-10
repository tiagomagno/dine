import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StepNavigation from '../StepNavigation';

const STEPS = [
    { step: 1, label: 'Dados do Negócio' },
    { step: 2, label: 'Endereço e Contato' },
    { step: 3, label: 'Operação' },
    { step: 4, label: 'Termos' },
];

describe('StepNavigation', () => {
    it('mostra todas as etapas com a etapa atual destacada @spec:AC-015', () => {
        render(<StepNavigation steps={STEPS} currentStep={2} />);

        STEPS.forEach((s) => expect(screen.getByText(s.label)).toBeInTheDocument());
        expect(screen.getByText('Endereço e Contato')).toHaveClass('text-[#e9463c]');
    });

    it('marca etapas concluídas com o ícone de check @spec:AC-015', () => {
        render(<StepNavigation steps={STEPS} currentStep={3} />);

        const concluidas = screen.getAllByText('check');
        expect(concluidas).toHaveLength(2);
    });

    it('marca a etapa atual com aria-current="step" @spec:AC-015', () => {
        render(<StepNavigation steps={STEPS} currentStep={3} />);

        expect(screen.getByText('3').closest('[aria-current="step"]')).toBeInTheDocument();
    });
});
