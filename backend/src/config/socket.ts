import { Server } from 'socket.io';

let ioInstance: Server | null = null;

/**
 * Configura o Socket.IO (deve ser chamado uma vez no startup)
 */
export function setIO(io: Server) {
    ioInstance = io;
}

/**
 * Obtém a instância do Socket.IO
 * @throws Error se Socket.IO não foi inicializado
 */
export function getIO(): Server {
    if (!ioInstance) {
        throw new Error('Socket.IO não foi inicializado. Chame setIO() primeiro.');
    }
    return ioInstance;
}

/**
 * Verifica se Socket.IO está inicializado
 */
export function isIOInitialized(): boolean {
    return ioInstance !== null;
}

/**
 * Avisa quem acompanha a comanda (loja do cliente) que algo mudou — pedido
 * novo, status alterado, comanda paga. Só um sinal, sem dados: o cliente
 * relê a comanda pela rota pública de sempre. Falha de socket não derruba
 * a operação que chamou.
 */
export function notificarComanda(comandaId: string) {
    if (!ioInstance) return;
    try {
        ioInstance.to(`comanda:${comandaId}`).emit('comanda:atualizada', { comandaId });
    } catch { /* tempo real é melhor esforço */ }
}

/**
 * Avisa as lojas abertas que o cardápio mudou (item esgotou ou voltou). Só um
 * sinal, sem dados: a tela relê o cardápio pela rota pública de sempre.
 */
export function notificarCardapio(estabelecimentoId: string) {
    if (!ioInstance) return;
    try {
        ioInstance.to(`cardapio:${estabelecimentoId}`).emit('cardapio:atualizado');
    } catch { /* tempo real é melhor esforço */ }
}
