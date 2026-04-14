// backend/services/embeddingService.js
import config from '../config/index.js';
import { withRetry, withTimeout } from '../utils/retry.js';
import { firstSuccessful, withPath } from '../utils/serviceUrls.js';
export async function embed(text) {
    const operation = async () => {
        const response = await firstSuccessful(config.ollama.urls, async (baseUrl) => {
            const result = await fetch(withPath(baseUrl, '/api/embeddings'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: config.ollama.embeddingModel,
                    prompt: text
                })
            });
            if (!result.ok) throw new Error(`Embedding failed: ${result.status}`);
            return result;
        });
        const data = await response.json();
        return data.embedding;
    };
    
    return withRetry(
        () => withTimeout(operation(), config.ollama.timeout),
        config.ollama.retries
    );
}
