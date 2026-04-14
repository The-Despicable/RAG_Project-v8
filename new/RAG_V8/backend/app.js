import express from 'express';
import cors from 'cors';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import config from './config/index.js';
import { handleQuery } from './controllers/chatController.js';
import { getCollection } from './services/vectorDB.js';
import { processDocument } from './services/documentProcessor.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

const app = express();

const queryLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: config.rateLimit.queriesPerMinute,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many queries, please try again later.' }
});

const uploadLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: config.rateLimit.uploadsPerHour,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many uploads, please try again later.' }
});

const upload = multer({
    dest: 'uploads/',
    limits: { fileSize: config.upload.maxSizeBytes }
});

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
    res.json({
        message: 'RAG server running',
        version: 'v9-audited'
    });
});

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString()
    });
});

app.get('/health/dependencies', async (req, res) => {
    const report = {
        backend: true,
        ollama: false,
        chroma: false,
        ollamaCandidates: config.ollama.urls,
        chromaCandidates: config.vectorDB.urls
    };

    for (const baseUrl of config.ollama.urls) {
        try {
            const response = await fetch(`${baseUrl}/api/tags`);
            if (response.ok) {
                report.ollama = true;
                report.ollamaUrl = baseUrl;
                break;
            }
        } catch {
        }
    }

    for (const baseUrl of config.vectorDB.urls) {
        try {
            const response = await fetch(`${baseUrl}/api/v2/heartbeat`);
            if (response.ok) {
                report.chroma = true;
                report.chromaUrl = baseUrl;
                break;
            }
        } catch {
        }
    }

    res.status(report.ollama && report.chroma ? 200 : 503).json(report);
});

function normalizeStreamBody(req, res, next) {
    if (req.method === 'GET') {
        req.body = {
            query: req.query.query,
            model: req.query.model,
            retrieval_mode: req.query.retrieval_mode,
            sessionId: req.query.sessionId,
            stream: true
        };
    } else {
        req.body = {
            ...req.body,
            stream: true
        };
    }
    next();
}

app.post('/query', queryLimiter, handleQuery);
app.get('/query/stream', queryLimiter, normalizeStreamBody, handleQuery);
app.post('/query/stream', queryLimiter, normalizeStreamBody, handleQuery);

app.post('/upload', uploadLimiter, upload.single('document'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!config.upload.allowedTypes.includes(req.file.mimetype)) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({
            error: `Unsupported file type: ${req.file.mimetype}`
        });
    }

    try {
        const result = await processDocument(req.file.path, req.file.originalname);
        res.json({
            success: true,
            document_id: result.id,
            chunks: result.chunks
        });
    } catch (err) {
        console.error('Upload error:', err);
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlink(req.file.path, () => {});
        }
        res.status(500).json({ error: `Upload failed: ${err.message}` });
    }
});

app.get('/documents', async (req, res) => {
    try {
        const collection = await getCollection();
        const results = await collection.get({ limit: 1000 });
        const ids = results.ids || [];
        const metadatas = results.metadatas || [];
        const documents = results.documents || [];

        const docMap = new Map();
        ids.forEach((id, idx) => {
            const metadata = metadatas[idx] || {};
            const documentId = metadata.document_id || id;
            const filename = metadata.filename || 'Unknown';
            const text = documents[idx] || '';

            if (!docMap.has(documentId)) {
                docMap.set(documentId, {
                    id: documentId,
                    filename,
                    status: 'ready',
                    chunk_count: 0,
                    token_count: 0,
                    size: 0,
                    created_at: new Date().toISOString(),
                    avg_similarity: 0.85
                });
            }

            const entry = docMap.get(documentId);
            entry.chunk_count += 1;
            entry.token_count += text.split(/\s+/).filter(Boolean).length;
            entry.size += Buffer.byteLength(text, 'utf-8');
        });

        res.json(Array.from(docMap.values()));
    } catch (err) {
        console.error('Documents error:', err);
        res.status(503).json({ error: 'Document store unavailable', documents: [] });
    }
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
