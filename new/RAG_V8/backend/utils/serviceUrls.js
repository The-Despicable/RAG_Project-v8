export async function firstSuccessful(candidates, attempt) {
    let lastError;

    for (const candidate of candidates) {
        try {
            return await attempt(candidate);
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error('No service candidates configured');
}

export function withPath(baseUrl, suffix) {
    return `${baseUrl.replace(/\/$/, '')}${suffix}`;
}
