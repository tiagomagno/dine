import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BoasVindasPage from '../page';

// useRouter do Next real devolve uma referência estável entre renders — o
// mock precisa fazer o mesmo, senão o efeito com dep `[router]` reroda a
// cada render (e como `setFormData` sempre cria objeto novo, nunca há
// bail-out do React: vira loop infinito só no teste, não em produção).
const mockRouter = { replace: vi.fn(), push: vi.fn() };
vi.mock('next/navigation', () => ({
    useRouter: () => mockRouter,
}));

vi.mock('next/image', () => ({
    default: (props: any) => <img {...props} alt={props.alt} />,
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

function mockMeResponse(estOverrides: Record<string, unknown> = {}) {
    return {
        ok: true,
        json: async () => ({
            id: 'u1',
            nome: 'Gestor Teste',
            email: 'gestor@example.com',
            estabelecimento: {
                id: 'e1',
                nome: 'Restaurante Teste',
                cnpj: null,
                cep: null,
                cidade: null,
                estado: 'SP',
                telefone: null,
                configuracoes: {},
                ...estOverrides,
            },
        }),
    };
}

function setupFetchMock(viaCepOverrides: Record<string, unknown> = {}) {
    const fetchMock = vi.fn((url: string) => {
        const u = String(url);
        if (u.includes('/api/auth/me/estabelecimento')) {
            return Promise.resolve({ ok: true, json: async () => ({ token: 'novo.jwt.token' }) });
        }
        if (u.includes('/api/auth/me')) {
            return Promise.resolve(mockMeResponse());
        }
        if (u.includes('viacep.com.br')) {
            return Promise.resolve({
                ok: true,
                json: async () => ({
                    logradouro: 'Avenida Paulista',
                    bairro: 'Bela Vista',
                    localidade: 'São Paulo',
                    uf: 'SP',
                    ...viaCepOverrides,
                }),
            });
        }
        return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

async function preencherDadosDoNegocio(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByText('Dados do Estabelecimento');
    await user.type(screen.getByLabelText('Nome Fantasia'), 'Meu Restaurante');
    await user.type(screen.getByLabelText('Telefone/WhatsApp'), '11999998888');
    await user.click(screen.getByRole('button', { name: /próximo passo/i }));
}

async function irParaOperacao(user: ReturnType<typeof userEvent.setup>) {
    render(<BoasVindasPage />);
    await preencherDadosDoNegocio(user);

    await screen.findByText('Onde fica seu negócio?');
    await user.type(screen.getByLabelText(/CEP/i), '01310100');
    await screen.findByText('Avenida Paulista, Bela Vista');
    await user.type(screen.getByLabelText('Número'), '1000');
    await user.click(screen.getByRole('button', { name: /próximo passo/i }));

    await screen.findByText('Configuração Operacional');
}

async function irParaTermos(user: ReturnType<typeof userEvent.setup>) {
    await irParaOperacao(user);
    await user.click(screen.getByRole('button', { name: /próximo passo/i }));
    await screen.findByText('Termos e Privacidade');
}

describe('BoasVindasPage — botão Finalizar Cadastro (Termos)', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        localStorage.setItem('token', 'fake-token');
    });

    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('vem desabilitado até os 3 checkboxes obrigatórios serem marcados', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        await irParaTermos(user);

        const botaoFinalizar = screen.getByRole('button', { name: /finalizar cadastro/i });
        expect(botaoFinalizar).toBeDisabled();

        await user.click(screen.getByRole('checkbox', { name: /li e aceito os termos de uso/i }));
        expect(botaoFinalizar).toBeDisabled();

        await user.click(screen.getByRole('checkbox', { name: /aceito a política de privacidade/i }));
        expect(botaoFinalizar).toBeDisabled();

        await user.click(screen.getByRole('checkbox', { name: /autorizo o tratamento de meus dados/i }));
        expect(botaoFinalizar).toBeEnabled();
    });
});

describe('BoasVindasPage — redesenho do wizard (cadastro-estabelecimento)', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        localStorage.setItem('token', 'fake-token');
    });

    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('remove o banner e mostra layout de duas colunas com sidebar de etapas @spec:AC-015', async () => {
        setupFetchMock();
        render(<BoasVindasPage />);

        await screen.findByText('Dados do Estabelecimento');

        expect(screen.queryByText(/Bem-vindo,/i)).not.toBeInTheDocument();
        expect(screen.getByRole('navigation', { name: /etapas do cadastro/i })).toBeInTheDocument();
    });

    it('Nome Fantasia e Razão Social aparecem lado a lado, no mesmo grid @spec:AC-016', async () => {
        setupFetchMock();
        render(<BoasVindasPage />);
        await screen.findByText('Dados do Estabelecimento');

        const nomeFantasia = screen.getByLabelText('Nome Fantasia');
        const razaoSocial = screen.getByLabelText('Razão Social');
        expect(nomeFantasia.closest('.grid')).toBe(razaoSocial.closest('.grid'));
    });

    it('Telefone/WhatsApp é obrigatório e Redes Sociais podem ser adicionadas na etapa Dados do Negócio @spec:AC-017', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        render(<BoasVindasPage />);
        await screen.findByText('Dados do Estabelecimento');

        expect(screen.getByLabelText('Telefone/WhatsApp')).toBeRequired();
        expect(screen.queryByLabelText('Telefone Comercial')).not.toBeInTheDocument();

        await user.type(screen.getByLabelText('Nome Fantasia'), 'Meu Restaurante');
        await user.click(screen.getByRole('button', { name: /próximo passo/i }));
        expect(screen.getByText('Dados do Estabelecimento')).toBeInTheDocument();

        await user.type(screen.getByLabelText('Telefone/WhatsApp'), '11999998888');
        await user.click(screen.getByRole('button', { name: /adicionar rede social/i }));
        await user.click(screen.getByRole('button', { name: /Instagram/i }));
        expect(screen.getByPlaceholderText(/Instagram — usuário ou link/i)).toBeInTheDocument();
    });

    it('busca o endereço automaticamente ao completar os 8 dígitos do CEP, sem precisar clicar @spec:AC-018', async () => {
        const user = userEvent.setup();
        const fetchMock = setupFetchMock();
        render(<BoasVindasPage />);
        await preencherDadosDoNegocio(user);
        await screen.findByText('Onde fica seu negócio?');

        await user.type(screen.getByLabelText(/CEP/i), '01310100');

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('viacep.com.br/ws/01310100/json/'));
        });
    });

    it('depois de uma busca de CEP bem-sucedida, os campos derivados viram exibição compacta @spec:AC-019', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        render(<BoasVindasPage />);
        await preencherDadosDoNegocio(user);
        await screen.findByText('Onde fica seu negócio?');

        await user.type(screen.getByLabelText(/CEP/i), '01310100');

        await screen.findByText('Avenida Paulista, Bela Vista');
        expect(screen.getByText('São Paulo - SP')).toBeInTheDocument();
        expect(screen.queryByLabelText('Logradouro')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Bairro')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument();
    });

    it('bloqueia o avanço da etapa Endereço quando o CEP está vazio @spec:AC-020', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        render(<BoasVindasPage />);
        await preencherDadosDoNegocio(user);
        await screen.findByText('Onde fica seu negócio?');

        expect(screen.getByLabelText(/CEP/i)).toBeRequired();

        await user.click(screen.getByRole('button', { name: /próximo passo/i }));

        expect(screen.getByText('Onde fica seu negócio?')).toBeInTheDocument();
    });

    it('wizard tem 4 etapas — a etapa "Responsável" não existe mais @spec:AC-021', async () => {
        setupFetchMock();
        render(<BoasVindasPage />);
        await screen.findByText('Dados do Estabelecimento');

        expect(screen.queryByText('Responsável')).not.toBeInTheDocument();
        expect(screen.getByText('Dados do Negócio')).toBeInTheDocument();
        expect(screen.getByText('Endereço e Contato')).toBeInTheDocument();
        expect(screen.getByText('Operação')).toBeInTheDocument();
        expect(screen.getByText('Termos')).toBeInTheDocument();
    });

    it('mostra cards de tipo de negócio; selecionar um preset ajusta os flags operacionais existentes @spec:AC-022', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        await irParaOperacao(user);

        const cardRestaurante = screen.getByRole('button', { name: /Restaurante\/Bar/i });
        await user.click(cardRestaurante);
        expect(cardRestaurante).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByText('Raio de entrega')).not.toBeInTheDocument();

        const cardDelivery = screen.getByRole('button', { name: /Delivery only/i });
        await user.click(cardDelivery);
        expect(cardDelivery).toHaveAttribute('aria-pressed', 'true');
        expect(cardRestaurante).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByText('Raio de entrega')).toBeInTheDocument();
    });

    it('horário de funcionamento ganha a categoria "Feriados", junto de Segunda a Sexta e Sábado e Domingo @spec:AC-023', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        await irParaOperacao(user);

        expect(screen.getByText('Segunda a Sexta')).toBeInTheDocument();
        expect(screen.getByText('Sábado e Domingo')).toBeInTheDocument();
        expect(screen.getByText('Feriados')).toBeInTheDocument();
    });

    it('selects de horário têm indicador visual de dropdown, sem sobrepor o ícone da categoria @spec:AC-024', async () => {
        const user = userEvent.setup();
        setupFetchMock();
        await irParaOperacao(user);

        const abreSelects = screen.getAllByLabelText(/horário de abertura/i);
        expect(abreSelects.length).toBe(3);

        const wrapper = abreSelects[0].closest('div');
        expect(wrapper).not.toBeNull();
        expect(wrapper!.querySelector('.material-symbols-outlined')).toHaveTextContent('expand_more');
        expect(abreSelects[0]).toHaveClass('appearance-none');
    });
});
