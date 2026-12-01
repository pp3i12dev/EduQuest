export const validateMatchingPairs = (rawPairs) => {
    if (!Array.isArray(rawPairs)) {
        return { ok: false, message: 'Los pares deben ser una lista' };
    }

    const pairs = rawPairs.map((p) => ({
        conceptoA: String(p?.conceptoA ?? '').trim().normalize('NFC'),
        conceptoB: String(p?.conceptoB ?? '').trim().normalize('NFC'),
    }));

    if (pairs.some((p) => !p.conceptoA || !p.conceptoB)) {
        return { ok: false, message: 'Todos los pares deben tener ambos conceptos' };
    }
    if (pairs.length < 3) {
        return { ok: false, message: 'Se necesitan al menos 3 pares' };
    }

    const keys = pairs.map((p) => p.conceptoA.toLowerCase());
    if (new Set(keys).size !== keys.length) {
        return { ok: false, message: 'No puede haber conceptos repetidos en la columna A' };
    }

    return { ok: true, pairs };
};