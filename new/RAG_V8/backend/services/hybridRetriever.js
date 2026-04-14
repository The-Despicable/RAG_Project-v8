// backend/services/hybridRetriever.js
import { ChromaClient } from 'chromadb';
import config from '../config/index.js';
import { embed } from './embeddingService.js';
import { keywordScore } from '../core/keywordScore.js';

let vectorCollection = null;
let documentStore = [];

function createClient() {
    const chromaUrl = new URL(config.vectorDB.urls[0] || config.vectorDB.url);
    return new ChromaClient({
        host: chromaUrl.hostname,
        port: Number(chromaUrl.port || 8000),
        ssl: chromaUrl.protocol === 'https:'
    });
}

export async function initializeHybridRetriever() {
    let lastError;

    for (const baseUrl of config.vectorDB.urls) {
        try {
            const chromaUrl = new URL(baseUrl);
            const chroma = new ChromaClient({
                host: chromaUrl.hostname,
                port: Number(chromaUrl.port || 8000),
                ssl: chromaUrl.protocol === 'https:'
            });
            vectorCollection = await chroma.getOrCreateCollection({
                name: config.vectorDB.collectionName
            });
            lastError = null;
            break;
        } catch (error) {
            lastError = error;
        }
    }

    if (!vectorCollection) {
        console.error('ChromaDB connection failed:', lastError);
        throw new Error('ChromaDB not available');
    }
    try {
        const results = await vectorCollection.get({ limit: 10000 });
        
        documentStore = results.documents.map((text, idx) => ({
            id: results.ids[idx],
            text,
            metadata: results.metadatas[idx]
        }));
        console.log(`Hybrid retriever ready: ${documentStore.length} chunks`);
    } catch (err) {
        console.warn('No documents in ChromaDB yet, starting fresh');
        documentStore = [];
    }
}

export async function refreshHybridRetriever() {
    await initializeHybridRetriever();
}

export async function hybridSearch(query, topK = 10) {
    if (!vectorCollection || documentStore.length === 0) {
        return [];
    }
    const queryEmbedding = await embed(query);
    let vectorResults = { ids: [[]], documents: [[]], metadatas: [[]], distances: [[]] };
    
    try {
        vectorResults = await vectorCollection.query({
            queryEmbeddings: [queryEmbedding],
            nResults: topK * 2
        });
    } catch (err) {
        console.warn('Vector search failed:', err.message);
    }
    const vectorDocs = (vectorResults.ids[0] || []).map((id, idx) => ({
        id,
        text: vectorResults.documents[0][idx],
        metadata: vectorResults.metadatas[0][idx],
        score: 1 - (vectorResults.distances[0]?.[idx] || 0)
    }));
    const bm25Docs = documentStore
        .map(doc => ({
            ...doc,
            score: keywordScore(query, doc.text)
        }))
        .filter(doc => doc.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK * 2);

    const k = 60;
    const fusedScores = new Map();
    
    [...vectorDocs, ...bm25Docs].forEach((doc, rank) => {
        const current = fusedScores.get(doc.id) || 0;
        fusedScores.set(doc.id, current + 1 / (k + rank + 1));
    });
    const allDocs = [...vectorDocs, ...bm25Docs];
    const uniqueDocs = Array.from(new Map(allDocs.map(d => [d.id, d])).values());
    
    const fused = uniqueDocs.map(doc => ({
        ...doc,
        fusedScore: fusedScores.get(doc.id) || 0
    }));
    fused.sort((a, b) => b.fusedScore - a.fusedScore);
    
    return fused.slice(0, topK).map(({ fusedScore, ...rest }) => rest);
}
export async function vectorSearch(query, topK = 5) {
    if (!vectorCollection) return [];
    
    const queryEmbedding = await embed(query);
    
    try {
        const results = await vectorCollection.query({
            queryEmbeddings: [queryEmbedding],
            nResults: topK
        });
        
        return results.ids[0].map((id, idx) => ({
            id,
            text: results.documents[0][idx],
            metadata: results.metadatas[0][idx],
            score: 1 - (results.distances[0]?.[idx] || 0)
        }));
    } catch (err) {
        console.warn('Vector search failed:', err.message);
        return [];
    }
}
export async function keywordSearch(query, topK = 5) {
    if (documentStore.length === 0) return [];

    return documentStore
        .map(doc => ({ ...doc, score: keywordScore(query, doc.text) }))
        .filter(d => d.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
}
