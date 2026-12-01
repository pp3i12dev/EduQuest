import {
    useState,
} from 'react';

export default function ReplyForm({
    onSubmit,
    isLoading,
}) {
    const [content, setContent] =
        useState('');

    const handleSubmit = (
        e
    ) => {
        e.preventDefault();

        if (
            !content.trim()
        )
            return;

        onSubmit(
            content.trim()
        );

        setContent('');
    };

    return (
        <form
            onSubmit={
                handleSubmit
            }
            className="rounded-2xl border border-slate-700 bg-slate-900 p-4"
        >
            <h3 className="mb-3 font-semibold text-white">
                Responder
            </h3>

            <textarea
                rows={5}
                value={
                    content
                }
                onChange={(e) =>
                    setContent(
                        e.target.value
                    )
                }
                placeholder="Escribí tu respuesta..."
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white"
            />

            <div className="mt-4 flex justify-end">

                <button
                    type="submit"
                    disabled={
                        isLoading
                    }
                    className="rounded-xl bg-blue-600 px-5 py-2 text-white hover:bg-blue-700"
                >
                    {isLoading
                        ? 'Enviando...'
                        : 'Responder'}
                </button>

            </div>
        </form>
    );
}