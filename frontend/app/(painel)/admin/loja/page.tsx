import { redirect } from 'next/navigation';

// O preview da loja agora fica em Minha Loja > Configurações > Identidade
export default function VisualizarLojaPage() {
    redirect('/admin/loja/configuracoes');
}
