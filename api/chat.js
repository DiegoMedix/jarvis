import { chatHandler } from '../chat-handler.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Usa POST.' });
  return chatHandler(req, res);
}
