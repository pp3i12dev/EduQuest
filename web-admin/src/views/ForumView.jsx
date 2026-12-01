import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    BookOpen,
    MessageSquareText,
    Plus,
    RefreshCw,
    Search,
    ChevronLeft,
} from 'lucide-react';

import {
    useForumSubjects,
    useForumThreads,
    useCreateThread,
} from '../hooks/useForum';
import ThreadCard from '../components/forum/ThreadCard';
import CreateThreadModal from '../components/forum/CreateThreadModal';

export default function ForumView() {
    const [searchParams, setSearchParams] = useSearchParams();

    const {
        data: subjectsData,
        isLoading: isLoadingSubjects,
        isError: isSubjectsError,
    } = useForumSubjects();

    const subjects = useMemo(() => {
        if (Array.isArray(subjectsData)) return subjectsData;
        if (Array.isArray(subjectsData?.subjects)) return subjectsData.subjects;
        if (Array.isArray(subjectsData?.data)) return subjectsData.data;
        return [];
    }, [subjectsData]);

    const querySubjectId = searchParams.get('subjectId');

    const [selectedSubjectId, setSelectedSubjectId] = useState(
        querySubjectId ? Number(querySubjectId) : ''
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [mobileShowThreads, setMobileShowThreads] = useState(
        Boolean(querySubjectId)
    );

    useEffect(() => {
        if (querySubjectId) {
            setSelectedSubjectId(Number(querySubjectId));
            setMobileShowThreads(true);
            return;
        }

        if (!selectedSubjectId && subjects.length > 0) {
            setSelectedSubjectId(subjects[0].id);
        }
    }, [querySubjectId, subjects, selectedSubjectId]);

    const {
        data: threadsData,
        isLoading: isLoadingThreads,
        isFetching: isFetchingThreads,
        isError: isThreadsError,
        refetch: refetchThreads,
    } = useForumThreads(selectedSubjectId);

    const createThreadMutation = useCreateThread();

    const threads = useMemo(() => {
        if (Array.isArray(threadsData)) return threadsData;
        if (Array.isArray(threadsData?.threads)) return threadsData.threads;
        if (Array.isArray(threadsData?.data)) return threadsData.data;
        return [];
    }, [threadsData]);

    const filteredThreads = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return threads;

        return threads.filter((thread) => {
            const title = (thread.title || '').toLowerCase();
            const content = (thread.content || '').toLowerCase();
            const authorName = `${thread.author?.firstName || ''} ${thread.author?.lastName || ''}`.toLowerCase();
            return (
                title.includes(q) ||
                content.includes(q) ||
                authorName.includes(q)
            );
        });
    }, [threads, searchQuery]);

    const selectedSubject = useMemo(
        () =>
            subjects.find(
                (subj) => Number(subj.id) === Number(selectedSubjectId)
            ) || null,
        [subjects, selectedSubjectId]
    );

    const handleSelectSubject = (id) => {
        const numericId = Number(id);
        setSelectedSubjectId(numericId);
        setSearchParams({ subjectId: String(numericId) });
        setMobileShowThreads(true);
    };

    const handleCreateThread = (payload) => {
        createThreadMutation.mutate(payload, {
            onSuccess: (created) => {
                setIsCreateModalOpen(false);
                const targetSubjectId = Number(
                    created?.subjectId || payload.subjectId
                );
                if (targetSubjectId && targetSubjectId !== Number(selectedSubjectId)) {
                    setSelectedSubjectId(targetSubjectId);
                    setSearchParams({ subjectId: String(targetSubjectId) });
                } else {
                    refetchThreads();
                }
            },
        });
    };

    return (
        <div className="mx-auto w-full max-w-7xl space-y-6 pb-8">
            {/* Encabezado principal */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-700/70 bg-slate-900/90 p-5 shadow-lg shadow-black/10 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-400">
                        Interacción asincrónica · EduQuest
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
                        Foro de Discusión
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Consultá dudas por materia, compartí apuntes y participá con docentes y compañeros.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={() => refetchThreads()}
                        disabled={!selectedSubjectId || isFetchingThreads}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={isFetchingThreads ? 'animate-spin text-blue-400' : ''}
                        />
                        Actualizar
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsCreateModalOpen(true)}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        <Plus size={17} />
                        Nuevo hilo
                    </button>
                </div>
            </div>

            {/* Layout de 2 paneles: Materias (izquierda) + Hilos (derecha) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Menú lateral de materias */}
                <aside
                    className={`lg:col-span-4 xl:col-span-3 ${
                        mobileShowThreads ? 'hidden lg:block' : 'block'
                    }`}
                >
                    <div className="eq-glass-card rounded-2xl border border-slate-700/70 bg-slate-900/90 p-4 shadow-md shadow-black/10">
                        <div className="mb-3 flex items-center justify-between px-1">
                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                Materias / Categorías
                            </span>
                            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-400">
                                {subjects.length}
                            </span>
                        </div>

                        {isLoadingSubjects ? (
                            <div className="space-y-2 py-2">
                                {[1, 2, 3, 4].map((n) => (
                                    <div
                                        key={n}
                                        className="h-11 animate-pulse rounded-xl bg-slate-800/80"
                                    />
                                ))}
                            </div>
                        ) : isSubjectsError ? (
                            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                                No se pudieron cargar las materias del foro.
                            </div>
                        ) : subjects.length === 0 ? (
                            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-center text-xs text-slate-400">
                                No hay materias disponibles en este momento.
                            </div>
                        ) : (
                            <nav className="space-y-1.5" aria-label="Materias del foro">
                                {subjects.map((subject) => {
                                    const isActive =
                                        Number(subject.id) === Number(selectedSubjectId);

                                    return (
                                        <button
                                            key={subject.id}
                                            type="button"
                                            onClick={() => handleSelectSubject(subject.id)}
                                            className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                                                isActive
                                                    ? 'border border-blue-500/40 bg-blue-600/20 text-white shadow-sm'
                                                    : 'border border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-white'
                                            }`}
                                        >
                                            <span className="flex min-w-0 items-center gap-2.5">
                                                <BookOpen
                                                    size={16}
                                                    className={
                                                        isActive
                                                            ? 'shrink-0 text-blue-400'
                                                            : 'shrink-0 text-slate-500'
                                                    }
                                                />
                                                <span className="truncate">
                                                    {subject.nombre}
                                                </span>
                                            </span>

                                            {typeof subject.threadsCount === 'number' && (
                                                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                                                    {subject.threadsCount}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </nav>
                        )}
                    </div>
                </aside>

                {/* Área principal: Hilos de discusión */}
                <section
                    className={`space-y-4 lg:col-span-8 xl:col-span-9 ${
                        !mobileShowThreads ? 'hidden lg:block' : 'block'
                    }`}
                >
                    <div className="flex flex-col gap-3 rounded-2xl border border-slate-700/70 bg-slate-900/90 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setMobileShowThreads(false)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 lg:hidden"
                            >
                                <ChevronLeft size={15} />
                                Materias
                            </button>

                            <div>
                                <h2 className="text-base font-bold text-white sm:text-lg">
                                    {selectedSubject
                                        ? selectedSubject.nombre
                                        : 'Seleccioná una materia'}
                                </h2>
                                <p className="text-xs text-slate-400">
                                    {filteredThreads.length}{' '}
                                    {filteredThreads.length === 1
                                        ? 'hilo encontrado'
                                        : 'hilos encontrados'}
                                </p>
                            </div>
                        </div>

                        <div className="relative w-full sm:w-64">
                            <Search
                                size={15}
                                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-500"
                            />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Buscar tema o autor..."
                                className="w-full rounded-xl border border-slate-700 bg-slate-800/90 py-2 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                            />
                        </div>
                    </div>

                    {!selectedSubjectId ? (
                        <div className="rounded-2xl border border-slate-700/70 bg-slate-900/80 p-10 text-center">
                            <MessageSquareText
                                size={36}
                                className="mx-auto mb-3 text-slate-500"
                            />
                            <p className="text-sm font-medium text-slate-300">
                                Elegí una materia del menú lateral para ver sus hilos de discusión.
                            </p>
                        </div>
                    ) : isLoadingThreads ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map((n) => (
                                <div
                                    key={n}
                                    className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70"
                                />
                            ))}
                        </div>
                    ) : isThreadsError ? (
                        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
                            <p className="text-sm font-medium text-rose-300">
                                Ocurrió un error al cargar los hilos de esta materia.
                            </p>
                            <button
                                type="button"
                                onClick={() => refetchThreads()}
                                className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                                Reintentar
                            </button>
                        </div>
                    ) : filteredThreads.length === 0 ? (
                        <div className="rounded-2xl border border-slate-700/70 bg-slate-900/80 p-10 text-center">
                            <MessageSquareText
                                size={36}
                                className="mx-auto mb-3 text-slate-500"
                            />
                            <p className="text-base font-semibold text-white">
                                {searchQuery
                                    ? 'No hay hilos que coincidan con tu búsqueda'
                                    : 'Todavía no hay hilos en esta materia'}
                            </p>
                            <p className="mt-1 text-sm text-slate-400">
                                {searchQuery
                                    ? 'Probá con otra palabra clave o limpiá el filtro.'
                                    : 'Sé el primero en abrir un tema de consulta o debate.'}
                            </p>
                            {!searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setIsCreateModalOpen(true)}
                                    className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                                >
                                    <Plus size={16} />
                                    Crear primer hilo
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredThreads.map((thread) => (
                                <ThreadCard key={thread.id} thread={thread} />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            <CreateThreadModal
                open={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                subjects={subjects}
                onCreate={handleCreateThread}
                isLoading={createThreadMutation.isPending}
            />
        </div>
    );
}