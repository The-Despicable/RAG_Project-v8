import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
const rootEnv = dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });
const backendEnv = dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

console.log('--- DOTENV LOAD DEBUG ---');
console.log('Root .env loaded:', !!rootEnv.parsed);
console.log('Backend .env loaded:', !!backendEnv.parsed);
console.log('OLLAMA_API_KEY in process.env:', process.env.OLLAMA_API_KEY ? 'PRESENT' : 'MISSING');
console.log('-------------------------');

function expandLocalCandidates(primaryUrl, extraList = '') {
    const seeds = [primaryUrl, ...extraList.split(',')].map(item => item.trim()).filter(Boolean);
    const derived = [];

    for (const seed of seeds) {
        try {
            const parsed = new URL(seed);
            derived.push(parsed.toString().replace(/\/$/, ''));

            if (parsed.hostname === 'localhost') {
                parsed.hostname = '127.0.0.1';
                derived.push(parsed.toString().replace(/\/$/, ''));
            } else if (parsed.hostname === '127.0.0.1') {
                parsed.hostname = 'localhost';
                derived.push(parsed.toString().replace(/\/$/, ''));
            }
        } catch {
        }
    }

    return [...new Set(derived)];
}

const defaultOllamaUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
const defaultChromaUrl = process.env.CHROMA_URL || 'http://localhost:8000';

export default {
    port: Number(process.env.PORT || 3000),
    ollama: {
        url: defaultOllamaUrl,
        urls: expandLocalCandidates(defaultOllamaUrl, process.env.OLLAMA_URLS || ''),
        model: process.env.OLLAMA_MODEL || 'llama3',
        embeddingModel: process.env.EMBEDDING_MODEL || 'nomic-embed-text',
        timeout: Number(process.env.OLLAMA_TIMEOUT || 30000),
        retries: Number(process.env.OLLAMA_RETRIES || 3),
        cloudUrl: process.env.OLLAMA_CLOUD_URL || 'https://api.ollama.ai',
        cloudApiKey: process.env.OLLAMA_API_KEY || '',
    },
    vectorDB: {
        url: defaultChromaUrl,
        urls: expandLocalCandidates(defaultChromaUrl, process.env.CHROMA_URLS || ''),
        collectionName: process.env.COLLECTION_NAME || 'rag_docs'
    },
    openRouter: {
        enabled: process.env.OPENROUTER_ENABLED === 'true',
        apiKey: process.env.OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || 'openai/gpt-3.5-turbo',
        timeout: 30000,
        retries: 2
    },
    llmFallbackOrder: process.env.LLM_FALLBACK_ORDER ? process.env.LLM_FALLBACK_ORDER.split(',') : ['ollama_local', 'ollama_cloud'],
    rewriteWithLLM: process.env.REWRITE_WITH_LLM === 'true',
    rateLimit: {
        queriesPerMinute: Number(process.env.RATE_LIMIT_QUERIES_PER_MINUTE || 20),
        uploadsPerHour: Number(process.env.RATE_LIMIT_UPLOADS_PER_HOUR || 10)
    },
    upload: {
        maxSizeBytes: Number(process.env.MAX_UPLOAD_SIZE || 10 * 1024 * 1024),
        allowedTypes: (process.env.ALLOWED_UPLOAD_TYPES || [
            'text/plain',
            'application/pdf',
            'text/markdown',
            'application/json',
            'text/csv'
        ].join(',')).split(',').map(type => type.trim()).filter(Boolean)
    },
    db: {
        path: process.env.DB_PATH || './data/chat_history.db'
    }
};
