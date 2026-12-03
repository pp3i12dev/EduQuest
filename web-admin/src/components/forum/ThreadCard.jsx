import { displayLabel } from "../../utils/displayLabels";
import { Link } from 'react-router-dom';
import {
    MessageSquare,
    Pin,
} from 'lucide-react';

const ROLE_STYLES = {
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

export default function ThreadCard({
    thread,
}) {
    const role =
        thread.author?.role;

    return (
        <Link
            to={`/dashboard/forum/thread/${thread.id}`}
            className="block rounded-2xl border border-slate-700 bg-slate-900 p-5 transition hover:border-blue-500/50 hover:bg-slate-800"
        >
            <div className="flex items-start justify-between gap-4">

                <div className="min-w-0 flex-1">

                    <div className="mb-3 flex items-center gap-2">

                        {thread.isPinned && (
                            <Pin
                                size={14}
                                className="text-amber-400"
                            />
                        )}

                        <span
                            className={`rounded-full border px-2 py-1 text-xs ${
                                ROLE_STYLES[
                                    role
                                ] ||
                                ROLE_STYLES
                                    .STUDENT
                            }`}
                        >
                            {ROLE_LABELS[
                                role
                            ] || displayLabel(role)}
                        </span>

                    </div>

                    <h3 className="truncate text-lg font-bold text-white">
                        {thread.title}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                        {thread.content}
                    </p>

                </div>

                <div className="text-right text-xs text-slate-500">

                    <p>
                        {
                            thread.author
                                ?.firstName
                        }{' '}
                        {
                            thread.author
                                ?.lastName
                        }
                    </p>

                </div>

            </div>

            <div className="mt-4 flex items-center gap-2 text-slate-400">

                <MessageSquare
                    size={16}
                />

                <span>
                    {
                        thread.repliesCount
                    }{' '}
                    respuestas
                </span>

            </div>
        </Link>
    );
}