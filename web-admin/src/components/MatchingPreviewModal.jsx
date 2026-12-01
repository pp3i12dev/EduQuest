import { X } from 'lucide-react';

function shuffle(array) {
    const copy = [...array];

    for (
        let i = copy.length - 1;
        i > 0;
        i--
    ) {
        const j = Math.floor(
            Math.random() * (i + 1)
        );

        [copy[i], copy[j]] = [
            copy[j],
            copy[i],
        ];
    }

    return copy;
}

export default function MatchingPreviewModal({
    open,
    onClose,
    title,
    pairs,
}) {
    if (!open) return null;

    const shuffledAnswers = shuffle(
        pairs.map((pair) => pair.conceptoB)
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">

            <div className="w-full max-w-5xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">

                <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">

                    <div>
                        <h2 className="text-xl font-bold text-white">
                            Vista previa
                        </h2>

                        <p className="mt-1 text-sm text-slate-400">
                            {title ||
                                'Actividad sin título'}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                        <X size={20} />
                    </button>

                </div>

                <div className="p-6">

                    <div className="mb-6 rounded-xl border border-emerald-700/30 bg-emerald-800/10 p-4">

                        <p className="text-sm text-emerald-300">
                            Esta es una simulación local del
                            juego que visualizarán los alumnos.
                        </p>

                    </div>

                    <div className="grid grid-cols-2 gap-8">

                        {/* Columna A */}

                        <div>

                            <h3 className="mb-4 text-lg font-semibold text-white">
                                Conceptos
                            </h3>

                            <div className="space-y-3">

                                {pairs.map(
                                    (
                                        pair,
                                        index
                                    ) => (
                                        <div
                                            key={`a-${index}`}
                                            className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white"
                                        >
                                            {
                                                pair.conceptoA
                                            }
                                        </div>
                                    )
                                )}

                            </div>

                        </div>

                        {/* Columna B */}

                        <div>

                            <h3 className="mb-4 text-lg font-semibold text-white">
                                Definiciones
                            </h3>

                            <div className="space-y-3">

                                {shuffledAnswers.map(
                                    (
                                        answer,
                                        index
                                    ) => (
                                        <div
                                            key={`b-${index}`}
                                            className="rounded-xl border border-blue-700/40 bg-blue-950/20 px-4 py-3 text-slate-200"
                                        >
                                            {answer}
                                        </div>
                                    )
                                )}

                            </div>

                        </div>

                    </div>

                    <div className="mt-8 flex justify-end">

                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl bg-blue-600 px-5 py-3 text-white hover:bg-blue-700"
                        >
                            Cerrar vista previa
                        </button>

                    </div>

                </div>

            </div>

        </div>
    );
}