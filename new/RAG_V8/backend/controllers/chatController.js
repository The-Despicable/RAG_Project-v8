import { advancedRAGPipeline } from '../services/ragService.js';

export const handleQuery = async (req, res) => {
    const {
        query,
        model = 'llama3',
        retrieval_mode = 'hybrid',
        stream = false
    } = req.body || {};

    if (typeof query !== 'string' || !query.trim()) {
        return res.status(400).json({ error: 'Query is required' });
    }

    if (query.length > 5000) {
        return res.status(400).json({ error: 'Query too long (max 5000 characters)' });
    }

    if (!['hybrid', 'vector', 'keyword'].includes(retrieval_mode)) {
        return res.status(400).json({ error: 'Invalid retrieval_mode' });
    }

    try {
        if (stream) {
            // SSE streaming response
            res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*'
            });

            const onToken = (token) => {
                res.write(`data: ${JSON.stringify({ type: 'token', content: token })}\n\n`);
            };

            const { response, sources } = await advancedRAGPipeline(query, {
                model,
                retrievalMode: retrieval_mode,
                stream: true,
                onToken
            });

            if (!response) {
                res.write(`data: ${JSON.stringify({ type: 'token', content: '' })}\n\n`);
            }
            res.write(`data: ${JSON.stringify({ done: true, sources })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
        } else {
            // Non-streaming
            const { response, sources } = await advancedRAGPipeline(query, {
                model,
                retrievalMode: retrieval_mode,
                stream: false
            });
            res.json({ answer: response, sources });
        }
    } catch (err) {
        console.error('Query handling failed:', err);
        if (!res.headersSent) {
            res.status(500).json({ error: err.message });
        } else {
            res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
            res.end();
        }
    }
};
