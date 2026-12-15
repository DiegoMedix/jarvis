import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
export async function chatHandler(req, res) {
  const { message, history = [], tasks = [] } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) return res.status(400).json({ error: 'Escribe un mensaje.' });
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'Falta configurar OPENAI_API_KEY.' });
  const safeHistory = Array.isArray(history) ? history.slice(-20).filter((item) => ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').map(({ role, content }) => ({ role, content: content.slice(0, 8000) })) : [];
  const safeTasks = Array.isArray(tasks) ? tasks.slice(0, 100).filter((task) => task && typeof task.title === 'string').map((task) => ({ title: task.title.slice(0, 200), done: Boolean(task.done) })) : [];
  const tools = [{ type: 'function', name: 'manage_tasks', description: 'Añade, completa o elimina tareas de la lista personal del usuario.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'complete', 'delete'] }, title: { type: 'string', description: 'Título de la tarea, necesario para añadir.' }, task_index: { type: 'integer', description: 'Índice de la tarea pendiente, empezando en 1.' } }, required: ['action'], additionalProperties: false }, strict: true }];
  const instructions = `Eres Jarvis, un asistente personal útil, claro y honesto. Habla en español salvo que te pidan otro idioma. No afirmes tener conciencia, autonomía permanente, acceso a otras apps, internet, cuentas o dispositivos. Solo puedes ejecutar las tareas locales mediante manage_tasks. Pide confirmación antes de acciones con efectos externos o sensibles; no tienes conectores para ellas. Responde conciso.\nTareas actuales (1 es la primera): ${JSON.stringify(safeTasks)}`;
  try {
    let input = [...safeHistory, { role: 'user', content: message.slice(0, 8000) }];
    let outputText = '';
    let currentTasks = safeTasks.map((task) => ({ ...task }));
    for (let round = 0; round < 3; round++) {
      const response = await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4.1-mini', instructions, input, tools, tool_choice: 'auto', store: false }) });
      const data = await response.json();
      if (!response.ok) return res.status(502).json({ error: data.error?.message || 'El proveedor de IA rechazó la solicitud.' });
      const calls = (data.output || []).filter((item) => item.type === 'function_call');
      outputText = (data.output || []).filter((item) => item.type === 'message').flatMap((item) => item.content || []).filter((item) => item.type === 'output_text').map((item) => item.text).join('\n');
      if (!calls.length) break;
      input = [...input, ...data.output];
      for (const call of calls) {
        let args;
        try { args = JSON.parse(call.arguments); } catch { args = {}; }
        let result = 'No se pudo realizar esa acción.';
        if (args.action === 'add' && typeof args.title === 'string' && args.title.trim()) { currentTasks.unshift({ title: args.title.trim().slice(0, 200), done: false, createdAt: new Date().toISOString() }); result = `Tarea añadida: ${args.title.trim()}`; }
        else if (['complete', 'delete'].includes(args.action) && Number.isInteger(args.task_index)) {
          const index = args.task_index - 1;
          if (index >= 0 && index < currentTasks.length) { if (args.action === 'delete') result = `Tarea eliminada: ${currentTasks.splice(index, 1)[0].title}`; else { currentTasks[index].done = true; result = `Tarea completada: ${currentTasks[index].title}`; } }
        }
        input.push({ type: 'function_call_output', call_id: call.call_id, output: result });
      }
    }
    res.json({ reply: outputText || 'Hecho.', tasks: currentTasks });
  } catch (error) {
    console.error('Chat provider error:', error.message);
    res.status(502).json({ error: 'No pude conectar con el proveedor de IA. Revisa la conexión y la clave API.' });
  }
}

if (process.env.NODE_ENV !== 'production' || process.env.RUN_LOCAL_SERVER === '1') {
  const express = (await import('express')).default;
  const app = express();
  const port = Number(process.env.PORT || 3000);
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(root, { extensions: ['html'] }));
  app.get('/api/status', (_req, res) => res.json({ aiConfigured: Boolean(process.env.OPENAI_API_KEY) }));
  app.post('/api/chat', chatHandler);
  app.listen(port, '0.0.0.0', () => console.log(`Jarvis disponible en http://localhost:${port}`));
}
