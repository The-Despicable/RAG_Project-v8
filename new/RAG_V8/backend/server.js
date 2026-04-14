import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '.env'), override: true });
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

import fs from 'fs';
import app from './app.js';
import config from './config/index.js';

fs.mkdirSync('uploads', { recursive: true });
fs.mkdirSync('data', { recursive: true });

console.log('--- SERVER STARTUP ---');
console.log('PORT:', config.port);
console.log('OLLAMA_API_KEY:', process.env.OLLAMA_API_KEY ? 'PRESENT' : 'MISSING');
console.log('--------------------');

const server = app.listen(config.port, () => {
    console.log(`RAG server running on http://localhost:${config.port}`);
});

process.on('SIGTERM', () => server.close());
process.on('SIGINT', () => server.close());
