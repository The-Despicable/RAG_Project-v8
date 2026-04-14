// backend/services/reranker.js
import { embed } from './embeddingService.js';
function cosineSimilarity(a, b) {
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
export async function mmrRerank(documents, query, lambda = 0.7, topK = 5) {
    if (documents.length <= topK) return documents;
    const queryEmbedding = await embed(query);
    
    const docsWithEmb = await Promise.all(
        documents.map(async doc => ({
            ...doc,
            embedding: await embed(doc.text)
        }))
    );
    const selected = [];
    const remaining = [...docsWithEmb];
    let bestIdx = 0;
    for (let i = 1; i < remaining.length; i++) {
        if (remaining[i].score > remaining[bestIdx].score) bestIdx = i;
    }
    selected.push(remaining[bestIdx]);
    remaining.splice(bestIdx, 1);
    while (selected.length < topK && remaining.length > 0) {
        let bestMMR = -Infinity;
        let bestIdx = -1;
        for (let i = 0; i < remaining.length; i++) {
            const candidate = remaining[i];
            const relevance = cosineSimilarity(candidate.embedding, queryEmbedding);
            
            let maxSim = 0;
            for (const sel of selected) {
                const sim = cosineSimilarity(candidate.embedding, sel.embedding);
                maxSim = Math.max(maxSim, sim);
            }
            
            const mmr = lambda * relevance - (1 - lambda) * maxSim;
            if (mmr > bestMMR) {
                bestMMR = mmr;
                bestIdx = i;
            }
        }
        
        selected.push(remaining[bestIdx]);
        remaining.splice(bestIdx, 1);
    }
    return selected.map(({ embedding, ...rest }) => rest);
}
export async function crossEncodeRerank(documents, query) {
    return documents;
}
