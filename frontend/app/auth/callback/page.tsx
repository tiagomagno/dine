'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { Loader2 } from 'lucide-react';
import Cookies from 'js-cookie';

function OAuthCallbackContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    useEffect(() => {
        const token = searchParams.get('token');
        if (token) {
            localStorage.setItem('token', token);
            // Mesmo motivo do login por senha: o middleware precisa do
            // token num cookie, não só no localStorage. Sem "manter
            // conectado" no OAuth — prazo padrão (7 dias).
            Cookies.set('token', token, { expires: 7, sameSite: 'lax' });
            toast.success('Bem-vindo!');
            window.location.href = '/admin/dashboard';
        } else {
            toast.error('Não foi possível concluir o login');
            router.replace('/auth/login');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <main className="min-h-screen w-full bg-surface-dim flex items-center justify-center">
            <Loader2 className="w-10 h-10 text-primary-container animate-spin" />
        </main>
    );
}

export default function OAuthCallbackPage() {
    return (
        <Suspense fallback={<main className="min-h-screen w-full bg-surface-dim" />}>
            <OAuthCallbackContent />
        </Suspense>
    );
}
