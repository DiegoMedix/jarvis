import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatHandler } from './chat-handler.js';

const root = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const port = Number(process.env.PORT || 3000);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(root, { extensions: ['html'] }));
app.get('/api/status', (_req, res) => res.json({ aiConfigured: Boolean(process.env.OPENAI_API_KEY) }));
app.post('/api/chat', chatHandler);
app.listen(port, '0.0.0.0', () => console.log(`Jarvis disponible en http://localhost:${port}`));
