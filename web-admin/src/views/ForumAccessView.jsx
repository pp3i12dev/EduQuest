import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { GraduationCap, LoaderCircle, AlertCircle } from 'lucide-react';
import axios from 'axios';
import api from '../api/axios';
import { AuthContext } from '../context/AuthContext';
import BackgroundLayout from '../layouts/BackgroundLayout';

export default function ForumAccessView() {
    const { loginContext } = useContext(AuthContext);
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [code] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('codigo') || '');
    const request = useRef(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        // El fragmento no llega al servidor web; retirarlo también del historial local.
        if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        if (!/^[a-f0-9]{64}$/.test(code)) {
            setError('El enlace de acceso no es válido. Volvé a EduQuest y tocá Foro nuevamente.');
            return;
        }
        // No usar el interceptor que añade el JWT de una posible sesión web anterior.
        if (!request.current) request.current = axios.post('/auth/forum-access/exchange', { code }, {
            baseURL: api.defaults.baseURL, timeout: 20000,
        });
        request.current.then(async ({ data }) => {
            if (!active) return;
            if (!data?.token || !data?.user?.roles?.includes('STUDENT')) throw new Error('Respuesta inválida');
            await queryClient.cancelQueries();
            if (!active) return;
            queryClient.clear();
            loginContext(data.user, data.token);
            navigate('/dashboard/forum', { replace: true });
        }).catch(err => {
            if (!active) return;
            const message = err.response?.data?.message;
            setError(typeof message === 'string' ? message : 'No se pudo abrir el foro. Volvé a EduQuest y tocá Foro nuevamente.');
        });
        return () => { active = false; };
    }, [code, loginContext, navigate, queryClient]);

    return (
        <main className="relative flex min-h-[100dvh] items-center justify-center bg-slate-950 p-5 text-white">
            <div className="pointer-events-none absolute inset-0"><BackgroundLayout /></div>
            <section className="relative w-full max-w-md rounded-3xl border border-blue-400/25 bg-slate-900/90 p-8 text-center shadow-xl" aria-live="polite">
                <GraduationCap className="mx-auto mb-4 h-14 w-14 text-cyan-300" aria-hidden="true" />
                <h1 className="text-2xl font-bold">Foro de EduWeb</h1>
                {error ? <>
                    <AlertCircle className="mx-auto my-4 text-amber-300" aria-hidden="true" />
                    <p role="alert" className="text-sm leading-relaxed text-slate-200">{error}</p>
                    <Link to="/login" replace className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500">Ir al inicio de sesión</Link>
                </> : <>
                    <LoaderCircle className="mx-auto my-4 animate-spin text-cyan-300" aria-hidden="true" />
                    <p className="text-sm text-slate-200">Abriendo el foro con tu sesión de EduQuest…</p>
                </>}
            </section>
        </main>
    );
}
