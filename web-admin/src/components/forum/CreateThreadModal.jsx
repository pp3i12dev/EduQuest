import {
    useState,
} from 'react';

import { X } from 'lucide-react';

export default function CreateThreadModal({
    open,
    onClose,
    subjects,
    onCreate,
    isLoading,
}) {
    const [title, setTitle] =
        useState('');

    const [
        content,
        setContent,
    ] = useState('');

    const [
        subjectId,
        setSubjectId,
    ] = useState('');

    if (!open) return null;

    const handleSubmit = (
        e
    ) => {
        e.preventDefault();

        onCreate({
            title,
            content,
            subjectId:
                Number(
                    subjectId
                ),
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">

            <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-6">

                <div className="mb-5 flex items-center justify-between">

                    <h2 className="text-xl font-bold text-white">
                        Nuevo hilo
                    </h2>

                    <button
                        onClick={
                            onClose
                        }
                    >
                        <X />
                    </button>

                </div>

                <form
                    onSubmit={
                        handleSubmit
                    }
                    className="space-y-4"
                >
                    <select
                        value={
                            subjectId
                        }
                        onChange={(e) =>
                            setSubjectId(
                                e.target
                                    .value
                            )
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white"
                    >
                        <option value="">
                            Seleccione materia
                        </option>

                        {subjects.map(
                            (
                                subject
                            ) => (
                                <option
                                    key={
                                        subject.id
                                    }
                                    value={
                                        subject.id
                                    }
                                >
                                    {
                                        subject.nombre
                                    }
                                </option>
                            )
                        )}
                    </select>

                    <input
                        value={
                            title
                        }
                        onChange={(e) =>
                            setTitle(
                                e.target
                                    .value
                            )
                        }
                        placeholder="Título"
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white"
                    />

                    <textarea
                        rows={6}
                        value={
                            content
                        }
                        onChange={(e) =>
                            setContent(
                                e.target
                                    .value
                            )
                        }
                        placeholder="Mensaje"
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white"
                    />

                    <div className="flex justify-end gap-3">

                        <button
                            type="button"
                            onClick={
                                onClose
                            }
                            className="rounded-xl px-4 py-2 text-slate-300"
                        >
                            Cancelar
                        </button>

                        <button
                            type="submit"
                            disabled={
                                isLoading
                            }
                            className="rounded-xl bg-blue-600 px-5 py-2 text-white"
                        >
                            {isLoading
                                ? 'Creando...'
                                : 'Crear hilo'}
                        </button>

                    </div>

                </form>

            </div>

        </div>
    );
}