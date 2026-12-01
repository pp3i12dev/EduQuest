import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Eye, Save } from 'lucide-react';

import {
    useCreateMatchingActivity,
    useMatchingActivity,
    useUpdateMatchingActivity,
} from '../hooks/useActivity';
import MatchingPreviewModal from '../components/MatchingPreviewModal';

export default function MatchingActivityView() {
    const navigate = useNavigate();
    const { id } = useParams();

    const [previewOpen, setPreviewOpen] = useState(false);

    const isEditMode = Boolean(id);

    const {
        data: activity,
        isLoading,
    } = useMatchingActivity(id);

    const createMutation = useCreateMatchingActivity();
    const updateMutation = useUpdateMatchingActivity();

    const [title, setTitle] = useState('');

    const [pairs, setPairs] = useState([
        {
            conceptoA: '',
            conceptoB: '',
        },
    ]);

    const [errors, setErrors] = useState([]);

    useEffect(() => {
        if (!activity) return;

        setTitle(activity.title || '');

        setPairs(
            activity.content?.pairs?.length
                ? activity.content.pairs
                : [
                      {
                          conceptoA: '',
                          conceptoB: '',
                      },
                  ]
        );
    }, [activity]);

    const addPair = () => {
        setPairs((current) => [
            ...current,
            {
                conceptoA: '',
                conceptoB: '',
            },
        ]);
    };

    const removePair = (index) => {
        setPairs((current) =>
            current.filter((_, i) => i !== index)
        );
    };

    const updatePair = (
    index,
    field,
    value
) => {
    setPairs((current) =>
        current.map((pair, i) =>
            i === index
                ? {
                      ...pair,
                      [field]: value,
                  }
                : pair
        )
    );
};

    const validate = () => {
        const newErrors = [];

        if (!title.trim()) {
            newErrors.push(
                'Debe ingresar un título.'
            );
        }

        if (pairs.length < 3) {
            newErrors.push(
                'Debe crear al menos 3 pares.'
            );
        }

        const emptyFields = pairs.some(
            (pair) =>
                !pair.conceptoA.trim() ||
                !pair.conceptoB.trim()
        );

        if (emptyFields) {
            newErrors.push(
                'Todos los conceptos deben completarse.'
            );
        }

        const keys = pairs.map((pair) =>
            pair.conceptoA
                .trim()
                .toLowerCase()
        );

        if (
            new Set(keys).size !== keys.length
        ) {
            newErrors.push(
                'No puede haber conceptos repetidos en la columna A.'
            );
        }

        setErrors(newErrors);

        return newErrors.length === 0;
    };

    const handleSave = async () => {
        if (!validate()) return;

        const payload = {
            title,
            pairs,
        };

        try {
            if (isEditMode) {
                await updateMutation.mutateAsync({
                    id,
                    payload,
                });
            } else {
                await createMutation.mutateAsync(
                    payload
                );
            }

            navigate(-1);
        } catch (error) {
            console.error(error);
        }
    };

    const isSaving =
        createMutation.isPending ||
        updateMutation.isPending;
        if (isLoading) {
        return (
            <div className="text-slate-300">
                Cargando actividad...
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-5xl">
            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-xl">

                <h1 className="mb-8 text-3xl font-bold text-white">
                    Crear actividad Relacionar conceptos
                </h1>

                <div className="mb-8">
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                        Título de la actividad
                    </label>

                    <input
                        value={title}
                        onChange={(e) =>
                            setTitle(
                                e.target.value
                            )
                        }
                        placeholder="Conceptos de Geometría"
                        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white"
                    />
                </div>

                <div>
                    <h2 className="mb-4 text-lg font-semibold text-white">
                        Pares de conceptos
                    </h2>

                    <div className="mb-3 grid grid-cols-[1fr_1fr_120px] gap-4 text-sm font-semibold text-slate-400">
                        <span>Concepto A</span>
                        <span>Concepto B</span>
                        <span />
                    </div>

                    <div className="space-y-4">
                        {pairs.map(
                            (pair, index) => (
                                <div
                                    key={index}
                                    className="grid grid-cols-[1fr_1fr_120px] gap-4"
                                >
                                    <input
                                        value={
                                            pair.conceptoA
                                        }
                                        onChange={(
                                            e
                                        ) =>
                                            updatePair(
                                                index,
                                                'conceptoA',
                                                e.target
                                                    .value
                                            )
                                        }
                                        className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white"
                                    />

                                    <input
                                        value={
                                            pair.conceptoB
                                        }
                                        onChange={(
                                            e
                                        ) =>
                                            updatePair(
                                                index,
                                                'conceptoB',
                                                e.target
                                                    .value
                                            )
                                        }
                                        className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white"
                                    />

                                    <button
                                        type="button"
                                        onClick={() =>
                                            removePair(
                                                index
                                            )
                                        }
                                        className="rounded-xl border border-red-500 text-red-400"
                                    >
                                        Eliminar
                                    </button>
                                </div>
                            )
                        )}
                    </div>

                    <div className="mt-5 flex items-center gap-4">
                        <button
                            type="button"
                            onClick={addPair}
                            className="flex items-center gap-2 rounded-xl border border-blue-500 px-4 py-3 text-blue-400"
                        >
                            <Plus size={18} />
                            Agregar par
                        </button>

                        <span className="text-sm text-slate-400">
                            Mínimo 3 pares
                        </span>
                    </div>
                </div>

                {errors.length > 0 && (
                    <div className="mt-6 rounded-xl border border-red-800 bg-red-950/20 p-4">
                        {errors.map(
                            (error, index) => (
                                <p
                                    key={index}
                                    className="text-red-400"
                                >
                                    • {error}
                                </p>
                            )
                        )}
                    </div>
                )}

                <div className="mt-10 flex items-center justify-between">
                    <div>
                        <button
                             type="button"
                             onClick={() =>
                             setPreviewOpen(true)
                             }
                             className="inline-flex items-center gap-2 rounded-xl border border-blue-500 px-4 py-3 text-blue-400 hover:bg-blue-500/10"
                >
                            <Eye size={18} />
                                  Vista previa
                        </button>
                </div>

                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() =>
                                navigate(-1)
                            }
                            className="px-4 py-3 text-slate-300"
                        >
                            Volver / cerrar
                        </button>

                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={isSaving}
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-white"
                        >
                            <Save size={18} />
                            {isSaving
                                ? 'Guardando...'
                                : 'Guardar'}
                        </button>
                    </div>
                </div>

            </div>
                 <MatchingPreviewModal
                             open={previewOpen}
                             onClose={() =>
                             setPreviewOpen(false)
                             }
                             title={title}
                             pairs={pairs.filter(
                                          (pair) =>
                                           pair.conceptoA &&
                                           pair.conceptoB
                                           )}
                 />
        </div>
    );
}