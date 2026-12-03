import { displayLabel } from "../../utils/displayLabels";
const ROLE_STYLES = {
    TEACHER:
        'border-l-emerald-500',

    STUDENT:
        'border-l-blue-500',

    DIRECTOR:
        'border-l-amber-500',

    SUPER_ADMIN:
        'border-l-purple-500',
};

const ROLE_LABELS = {
    TEACHER: 'Docente',
    STUDENT: 'Alumno',
    DIRECTOR: 'Directivo',
    SUPER_ADMIN: 'Administrador',
};

export default function ReplyCard({
    reply,
}) {
    return (
        <div
            className={`rounded-xl border border-slate-700 bg-slate-900 p-4 border-l-4 ${
                ROLE_STYLES[
                    reply.author.role
                ]
            }`}
        >
            <div className="mb-3 flex items-center gap-2">

                <span className="font-semibold text-white">
                    {
                        reply.author
                            .firstName
                    }{' '}
                    {
                        reply.author
                            .lastName
                    }
                </span>

                <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                    {
                        ROLE_LABELS[reply.author.role] || displayLabel(reply.author.role)
                    }
                </span>

            </div>

            <p className="whitespace-pre-wrap text-slate-300">
                {reply.content}
            </p>
        </div>
    );
}