// backend/services/ragService.js
import { rewriteQuery } from './queryRewriter.js';
import { hybridSearch, vectorSearch, keywordSearch, initializeHybridRetriever } from './hybridRetriever.js';
import { mmrRerank } from './reranker.js';
import { generateResponse } from './generationService.js';
import config from '../config/index.js';
let initialized = false;
async function ensureInitialized() {
    if (!initialized) {
        try {
            await initializeHybridRetriever();
            initialized = true;
        } catch (err) {
            console.warn('Retriever init failed:', err.message);
        }
    }
}
export async function advancedRAGPipeline(query, options = {}) {
    await ensureInitialized();
    
    const {
        model = config.ollama.model,
        retrievalMode = 'hybrid',
        stream = false,
        onToken = null
    } = options;
    try {
        const queries = await rewriteQuery(query);
        console.log(`Query: "${query}" → ${queries.length} variations`);
        let allResults = [];
        for (const q of queries) {
            let results;
            if (retrievalMode === 'hybrid') {
                results = await hybridSearch(q, 20);
            } else if (retrievalMode === 'vector') {
                results = await vectorSearch(q, 20);
            } else if (retrievalMode === 'keyword') {
                results = await keywordSearch(q, 20);
            } else {
                results = await hybridSearch(q, 20);
            }
            allResults.push(...results);
        }
        const uniqueMap = new Map();
        allResults.forEach(doc => {
            const existing = uniqueMap.get(doc.id);
            if (!existing || doc.score > existing.score) {
                uniqueMap.set(doc.id, doc);
            }
        });
        const uniqueResults = Array.from(uniqueMap.values());
        let finalDocs = uniqueResults.slice(0, 10);
        if (finalDocs.length > 3) {
            try {
                finalDocs = await mmrRerank(finalDocs, query, 0.7, 5);
            } catch (err) {
                console.warn('Reranking failed:', err.message);
            }
        }
        const context = finalDocs.map(doc => doc.text).join('\n\n');
        const response = await generateResponse(query, context, { model, stream, onToken });
        const sources = finalDocs.map(doc => ({
            id: doc.id,
            filename: doc.metadata?.filename || 'Document',
            score: doc.score,
            chunk_text: doc.text.substring(0, 200)
        }));
        return { response, sources };
    } catch (error) {
        console.error('RAG pipeline error:', error);
        throw new Error(`RAG pipeline failed: ${error.message}`);
    }
}
