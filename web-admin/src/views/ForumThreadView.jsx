import { displayLabel } from "../utils/displayLabels";
import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    MessageSquare,
    Pin,
    RefreshCw,
} from 'lucide-react';

import {
    useForumThread,
    useCreateReply,
} from '../hooks/useForum';
import ReplyCard from '../components/forum/ReplyCard';
import ReplyForm from '../components/forum/ReplyForm';

const AUTHOR_BADGE_STYLES = {
    TEACHER:
        'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    STUDENT:
        'border-blue-500/30 bg-blue-500/10 text-blue-300',
    DIRECTOR:
        'border-amber-500/30 bg-amber-500/10 text-amber-300',
    SUPER_ADMIN:
        'border-purple-500/30 bg-purple-500/10 text-purple-300',
};

const ROLE_LABELS = {
    TEACHER: 'Docente',
    STUDENT: 'Alumno',
    DIRECTOR: 'Directivo',
    SUPER_ADMIN: 'Administrador',
};

export default function ForumThreadView() {
    const { id } = useParams();

    const {
        data: threadData,
        isLoading,
        isFetching,
        isError,
        refetch,
    } = useForumThread(id);

    const createReplyMutation = useCreateReply();

    const thread = useMemo(() => {
        if (!threadData) return null;
        return threadData.thread || threadData.data || threadData;
    }, [threadData]);

    const replies = useMemo(() => {
        if (!thread) return [];
        if (Array.isArray(thread.replies)) return thread.replies;
        if (Array.isArray(threadData?.replies)) return threadData.replies;
        return [];
    }, [thread, threadData]);

    const handleReplySubmit = (content) => {
        if (!id) return;

        createReplyMutation.mutate(
            {
                threadId: id,
                payload: { content },
            },
            {
                onSuccess: () => {
                    refetch();
                },
            }
        );
    };

    const backToForumPath = thread?.subjectId
        ? `/dashboard/forum?subjectId=${thread.subjectId}`
        : '/dashboard/forum';

    const authorRole = thread?.author?.role;

    return (
        <div className="mx-auto w-full max-w-5xl space-y-6 pb-8">
            {/* Barra superior de navegación y refresco */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                    to={backToForumPath}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                    <ArrowLeft size={16} />
                    Volver al foro
                </Link>

                <button
                    type="button"
                    onClick={() => refetch()}
                    disabled={isFetching}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={isFetching ? 'animate-spin text-blue-400' : ''}
                    />
                    Actualizar
                </button>
            </div>

            {isLoading ? (
                <div className="space-y-4">
                    <div className="h-44 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/80" />
                    <div className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
                </div>
            ) : isError || !thread ? (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8 text-center">
                    <p className="text-base font-semibold text-rose-300">
                        No se pudo cargar el hilo solicitado.
                    </p>
                    <p className="mt-1 text-sm text-rose-200/80">
                        Es posible que el tema haya sido eliminado o que haya un problema de conexión.
                    </p>
                    <Link
                        to="/dashboard/forum"
                        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
                    >
                        Ir al foro
                    </Link>
                </div>
            ) : (
                <>
                    {/* Tarjeta principal del hilo */}
                    <article className="eq-glass-card rounded-2xl border border-slate-700/70 bg-slate-900/90 p-6 shadow-lg shadow-black/10">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                                {thread.isPinned && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                                        <Pin size={13} />
                                        Fijado
                                    </span>
                                )}

                                {authorRole && (
                                    <span
                                        className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                                            AUTHOR_BADGE_STYLES[authorRole] ||
                                            AUTHOR_BADGE_STYLES.STUDENT
                                        }`}
                                    >
                                        {ROLE_LABELS[authorRole] || displayLabel(authorRole)}
                                    </span>
                                )}

                                {thread.subject?.nombre && (
                                    <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                                        {thread.subject.nombre}
                                    </span>
                                )}
                            </div>

                            <span className="text-xs text-slate-400">
                                {thread.author?.firstName} {thread.author?.lastName}
                            </span>
                        </div>

                        <h1 className="text-xl font-bold text-white sm:text-2xl">
                            {thread.title}
                        </h1>

                        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-300 sm:text-base">
                            {thread.content}
                        </p>

                        <div className="mt-5 flex items-center gap-2 border-t border-slate-800 pt-4 text-xs text-slate-400">
                            <MessageSquare size={15} />
                            <span>
                                {replies.length}{' '}
                                {replies.length === 1 ? 'respuesta' : 'respuestas'}
                            </span>
                        </div>
                    </article>

                    {/* Listado de respuestas */}
                    <section className="space-y-3" aria-label="Respuestas del hilo">
                        <h2 className="text-base font-bold text-white">
                            Respuestas ({replies.length})
                        </h2>

                        {replies.length === 0 ? (
                            <div className="rounded-2xl border border-slate-700/70 bg-slate-900/70 p-6 text-center text-sm text-slate-400">
                                Todavía no hay respuestas en este hilo. ¡Escribí el primer aporte!
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {replies.map((reply) => (
                                    <ReplyCard key={reply.id} reply={reply} />
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Formulario para responder */}
                    <ReplyForm
                        onSubmit={handleReplySubmit}
                        isLoading={createReplyMutation.isPending}
                    />
                </>
            )}
        </div>
    );
}