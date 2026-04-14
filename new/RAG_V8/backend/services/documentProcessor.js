import fs from 'fs/promises';
import { PDFParse } from 'pdf-parse';
import { chunkText } from '../core/chunker.js';
import { embed } from './embeddingService.js';
import { getCollection } from './vectorDB.js';
import { refreshHybridRetriever } from './hybridRetriever.js';

export async function processDocument(filePath, filename) {
    const dataBuffer = await fs.readFile(filePath);

    let text;
    if (filename.toLowerCase().endsWith('.pdf')) {
        const pdfData = await new PDFParse({ data: dataBuffer }).getText();
        text = pdfData.text;
    } else {
        text = dataBuffer.toString('utf-8');
    }

    const chunks = chunkText(text).map(chunk => chunk.trim()).filter(chunk => chunk.length > 20);
    const collection = await getCollection();
    const documentId = `${filename}-${Date.now()}`;
    const ids = [];
    const embeddings = [];
    const documents = [];

    for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const embedding = await embed(chunk);
        ids.push(`${documentId}-${i}`);
        embeddings.push(embedding);
        documents.push(chunk);
    }

    if (ids.length > 0) {
        await collection.add({
            ids,
            embeddings,
            documents,
            metadatas: ids.map((_, index) => ({
                filename,
                document_id: documentId,
                chunk_index: index,
                total_chunks: ids.length
            }))
        });
    }

    await refreshHybridRetriever().catch(() => {});
    await fs.unlink(filePath).catch(() => {});

    return { id: documentId, chunks: ids.length };
}
