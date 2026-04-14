// backend/services/queryRewriter.js
import config from '../config/index.js';
import { withRetry, withTimeout } from '../utils/retry.js';
import { firstSuccessful, withPath } from '../utils/serviceUrls.js';
const synonyms = {
    'revenue': ['income', 'sales', 'earnings'],
    'growth': ['expansion', 'increase'],
    'forecast': ['projection', 'prediction'],
    'cost': ['expense', 'spending']
};
export async function rewriteQuery(originalQuery) {
    const queries = [originalQuery];
    const words = originalQuery.toLowerCase().split(/\s+/);
    let expanded = originalQuery;
    for (const word of words) {
        if (synonyms[word]) {
            synonyms[word].forEach(syn => { expanded += ' ' + syn; });
        }
    }
    if (expanded !== originalQuery) queries.push(expanded);
    if (config.rewriteWithLLM) {
        try {
            const response = await withRetry(
                () => withTimeout(
                    firstSuccessful(config.ollama.urls, (baseUrl) => fetch(withPath(baseUrl, '/api/generate'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model: 'tinyllama',
                            prompt: `Rephrase: "${originalQuery}"`,
                            stream: false
                        })
                    })),
                    config.ollama.timeout
                ),
                config.ollama.retries
            );
            const data = await response.json();
            const rephrased = data.response.trim();
            if (rephrased && !queries.includes(rephrased)) {
                queries.push(rephrased);
            }
        } catch (err) {
            console.warn('LLM rewrite failed:', err.message);
        }
    }
    return [...new Set(queries)];
}
