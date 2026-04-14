// backend/services/generationService.js
import fs from 'fs';
import config from '../config/index.js';
import { withRetry, withTimeout } from '../utils/retry.js';
import { firstSuccessful, withPath } from '../utils/serviceUrls.js';

const logFile = './generation-debug.log';
function debugLog(msg) {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);
}

function buildPrompt(query, context) {
    return `You are a precise assistant. Answer using the context below. If unsure, say so.
Context:
${context || 'No documents indexed.'}
Question: ${query}
Answer:`;
}

export async function generateResponse(query, context, options = {}) {
    const { model, stream, onToken } = options;
    const providers = config.llmFallbackOrder;

    debugLog(`ENTRY: generateResponse called with model=${model}, stream=${stream}`);
    debugLog(`CONFIG: llmFallbackOrder=${JSON.stringify(providers)}`);

    let lastError;
    for (const provider of providers) {
        try {
            debugLog(`TRYING provider: ${provider}`);
            console.log(`Using provider: ${provider}`);
            return await attemptGeneration(provider, query, context, model, stream, onToken);
        } catch (err) {
            debugLog(`PROVIDER FAIL: ${provider} - ${err.message}`);
            console.warn(`Provider ${provider} failed:`, err.message);
            lastError = err;
        }
    }
    throw new Error(`All providers failed: ${lastError?.message}`);
}
async function attemptGeneration(provider, query, context, model, stream, onToken) {
    if (provider === 'ollama_local') {
        return ollamaLocal(query, context, model, stream, onToken);
    } else if (provider === 'ollama_cloud') {
        return ollamaCloud(query, context, model, stream, onToken);
    } else if (provider === 'openrouter') {
        return openRouter(query, context, model, stream, onToken);
    }
    throw new Error(`Unknown provider: ${provider}`);
}
async function ollamaLocal(query, context, model, stream, onToken) {
    const response = await firstSuccessful(config.ollama.urls, async (baseUrl) => {
        const result = await fetch(withPath(baseUrl, '/api/generate'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                prompt: buildPrompt(query, context),
                stream
            })
        });

        if (!result.ok) throw new Error(`Ollama error: ${result.status}`);
        return result;
    });

    return handleOllamaResponse(response, stream, onToken);
}
async function ollamaCloud(query, context, model, stream, onToken) {
    if (!config.ollama.cloudApiKey) throw new Error('Cloud API key missing');
    
    const response = await fetch(`${config.ollama.cloudUrl}/api/generate`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.ollama.cloudApiKey}`
        },
        body: JSON.stringify({
            model: model.replace('-cloud', ''),
            prompt: buildPrompt(query, context),
            stream
        })
    });
    
    if (!response.ok) throw new Error(`Cloud error: ${response.status}`);
    return handleOllamaResponse(response, stream, onToken);
}
async function openRouter(query, context, model, stream, onToken) {
    if (!config.openRouter.enabled || !config.openRouter.apiKey) {
        throw new Error('OpenRouter not configured');
    }

    console.error('🔴 OpenRouter Request:', {
        url: 'https://openrouter.ai/api/v1/chat/completions',
        model: config.openRouter.model,
        apiKeyLength: config.openRouter.apiKey?.length || 0,
        apiKeyPrefix: config.openRouter.apiKey?.substring(0, 10) + '...' || 'MISSING'
    });

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.openRouter.apiKey}`
            },
            body: JSON.stringify({
                model: config.openRouter.model,
                messages: [
                    { role: 'system', content: 'You are a helpful assistant.' },
                    { role: 'user', content: `Context:\n${context}\n\nQuery: ${query}` }
                ],
                stream
            })
        });

        console.error('🔴 OpenRouter Response Status:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('🔴 OpenRouter Error Body:', errorText);
            throw new Error(`OpenRouter HTTP ${response.status}: ${errorText}`);
        }

        if (stream) {
            return handleOpenRouterStream(response, onToken);
        } else {
            const data = await response.json();
            return data.choices[0].message.content;
        }
    } catch (error) {
        console.error('🔴 OpenRouter Fetch Failed:', error.message, error.stack);
        throw error;
    }
}
async function handleOllamaResponse(response, stream, onToken) {
    if (stream) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = '';
        
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value);
            const lines = chunk.split('\n').filter(l => l.trim());
            for (const line of lines) {
                try {
                    const data = JSON.parse(line);
                    if (data.response) {
                        fullText += data.response;
                        if (onToken) onToken(data.response);
                    }
                } catch (e) {}
            }
        }
        return fullText;
    } else {
        const data = await response.json();
        return data.response || '';
    }
}
async function handleOpenRouterStream(response, onToken) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter(l => l.startsWith('data: '));
        for (const line of lines) {
            const data = line.slice(6);
            if (data === '[DONE]') continue;
            try {
                const json = JSON.parse(data);
                const token = json.choices?.[0]?.delta?.content || '';
                if (token) {
                    fullText += token;
                    if (onToken) onToken(token);
                }
            } catch (e) {}
        }
    }
    return fullText;
}
