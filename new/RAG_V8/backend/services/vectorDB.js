import { ChromaClient } from 'chromadb';
import config from '../config/index.js';

let client = null;
let collection = null;

function createClient(baseUrl) {
    const chromaUrl = new URL(baseUrl);
    return new ChromaClient({
        host: chromaUrl.hostname,
        port: Number(chromaUrl.port || 8000),
        ssl: chromaUrl.protocol === 'https:'
    });
}

export async function getCollection() {
    if (collection) return collection;

    let lastError;
    for (const baseUrl of config.vectorDB.urls) {
        try {
            client = createClient(baseUrl);
            collection = await client.getOrCreateCollection({
                name: config.vectorDB.collectionName,
                metadata: { 'hnsw:space': 'cosine' }
            });
            return collection;
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error('Unable to connect to ChromaDB');
}
