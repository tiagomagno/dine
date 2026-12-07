import { redirect } from 'next/navigation';

// Fila de espera agora é uma aba de Reservas
export default function FilaPage() {
    redirect('/admin/recepcao/reservas?aba=fila');
}
