const form = document.querySelector('#chatForm');
const input = document.querySelector('#messageInput');
const hero = document.querySelector('#hero');
const conversation = document.querySelector('#conversation');
const toast = document.querySelector('#toast');
const taskPanel = document.querySelector('#taskPanel');
const taskList = document.querySelector('#taskList');
const statusNode = document.querySelector('#connectionStatus');
let toastTimer;
let messages = JSON.parse(localStorage.getItem('jarvis-messages') || '[]');
let tasks = JSON.parse(localStorage.getItem('jarvis-tasks') || '[]');
let speaking = false;
const supportsSpeech = 'speechSynthesis' in window;

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}

function setOnline(online) {
  statusNode.lastChild.textContent = online ? ' SISTEMA CONECTADO' : ' MODO LOCAL';
  statusNode.classList.toggle('offline', !online);
}

function revealConversation() {
  hero.classList.add('hidden');
  taskPanel.classList.add('hidden');
  conversation.classList.remove('hidden');
}

function renderMessages() {
  conversation.replaceChildren();
  messages.forEach(({ role, content }) => addMessage(content, role === 'user' ? 'user' : 'assistant', false));
  conversation.scrollTop = conversation.scrollHeight;
}

function addMessage(text, author, save = true) {
  const row = document.createElement('div');
  row.className = `message-row ${author}`;
  if (author === 'assistant') {
    const avatar = document.createElement('div'); avatar.className = 'message-avatar'; avatar.textContent = '✦'; row.append(avatar);
  }
  const bubble = document.createElement('div'); bubble.className = 'message-bubble'; bubble.textContent = text; row.append(bubble);
  conversation.append(row);
  if (save) {
    messages.push({ role: author === 'user' ? 'user' : 'assistant', content: text });
    messages = messages.slice(-80);
    localStorage.setItem('jarvis-messages', JSON.stringify(messages));
  }
  conversation.scrollTop = conversation.scrollHeight;
  return row;
}

function renderTasks() {
  taskList.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement('p'); empty.className = 'empty-tasks'; empty.textContent = 'Aún no tienes tareas. Pídele a Jarvis que añada una o escríbela abajo.'; taskList.append(empty); return;
  }
  tasks.forEach((task, index) => {
    const row = document.createElement('label'); row.className = `task-row${task.done ? ' done' : ''}`;
    const check = document.createElement('input'); check.type = 'checkbox'; check.checked = task.done;
    check.addEventListener('change', () => { tasks[index].done = check.checked; persistTasks(); renderTasks(); });
    const title = document.createElement('span'); title.textContent = task.title;
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'task-remove'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Eliminar tarea');
    remove.addEventListener('click', (event) => { event.preventDefault(); tasks.splice(index, 1); persistTasks(); renderTasks(); });
    row.append(check, title, remove); taskList.append(row);
  });
}
function persistTasks() { localStorage.setItem('jarvis-tasks', JSON.stringify(tasks)); }
function addTask(title) {
  tasks.unshift({ title, done: false, createdAt: new Date().toISOString() }); persistTasks(); renderTasks();
}

function speak(text) {
  if (!supportsSpeech || !speaking) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'es-CO'; utterance.rate = 1; utterance.pitch = .95;
  speechSynthesis.speak(utterance);
}

function localReply(text) {
  const value = text.toLowerCase();
  const taskRequest = value.match(/(?:añade|agrega|crea|recuerda|anota|pon) (?:una tarea|tarea|recordatorio|que|esto)?\s*(?:de|para)?\s*(.+)/i);
  if (taskRequest) {
    const title = taskRequest[1].replace(/[.!?]+$/, '').trim();
    if (title.length > 2) { addTask(title); return `Listo. Añadí “${title}” a tu lista de tareas.`; }
  }
  if (/(mis tareas|lista de tareas|qué tengo pendiente)/.test(value)) {
    const pending = tasks.filter((task) => !task.done);
    return pending.length ? `Tienes ${pending.length} tarea${pending.length === 1 ? '' : 's'} pendiente${pending.length === 1 ? '' : 's'}: ${pending.map((task) => task.title).join('; ')}.` : 'No tienes tareas pendientes. Puedes pedirme que añada una.';
  }
  if (/(hola|buenas|buenos días|buenas tardes|hey)/.test(value)) return '¡Hola, Diego! Estoy listo. Puedo ayudarte a pensar, organizarte y llevar una lista de tareas.';
  if (/(hora|qué hora|hora mundial)/.test(value)) return `Son las ${new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Bogota' }).format(new Date())} en Bogotá.`;
  if (/(clima|tiempo)/.test(value)) return 'El clima aún necesita una fuente meteorológica conectada. Puedes preguntarme la hora o pedirme que gestione tus tareas.';
  return 'La conexión de IA no está configurada. Puedo gestionar tareas localmente; para activar conversación inteligente, añade OPENAI_API_KEY en el archivo .env y reinicia el servidor.';
}

async function send(text) {
  const message = text.trim(); if (!message) return;
  revealConversation(); addMessage(message, 'user'); input.value = ''; input.disabled = true;
  const pending = addMessage('', 'assistant');
  pending.querySelector('.message-bubble').innerHTML = '<div class="thinking"><span></span><span></span><span></span></div>';
  let answer;
  try {
    const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, history: messages.slice(-20), tasks }) });
    if (response.ok) { const data = await response.json(); answer = data.reply; if (data.tasks) { tasks = data.tasks; persistTasks(); renderTasks(); } setOnline(true); }
    else {
      const issue = await response.json().catch(() => ({}));
      throw new Error(issue.error || `API ${response.status}`);
    }
  } catch (error) {
    setOnline(false);
    answer = error instanceof TypeError ? localReply(message) : `No pude responder: ${error.message}`;
  }
  pending.querySelector('.message-bubble').textContent = answer;
  messages.push({ role: 'assistant', content: answer }); messages = messages.slice(-80); localStorage.setItem('jarvis-messages', JSON.stringify(messages));
  conversation.scrollTop = conversation.scrollHeight; input.disabled = false; input.focus(); speak(answer);
}

form.addEventListener('submit', (event) => { event.preventDefault(); send(input.value); });
document.querySelectorAll('[data-prompt]').forEach((button) => button.addEventListener('click', () => send(button.dataset.prompt)));
document.querySelectorAll('[data-toast]').forEach((button) => button.addEventListener('click', () => notify(button.dataset.toast)));
document.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => send(button.dataset.action === 'time' ? '¿Qué hora es en Bogotá?' : '¿Cómo está el clima?')));
document.querySelector('#themeButton').addEventListener('click', () => document.body.classList.toggle('light'));
document.querySelector('#profileButton').addEventListener('click', () => notify('La configuración del proveedor de IA está en el archivo .env.'));
document.querySelector('#attachButton').addEventListener('click', () => notify('La carga de archivos todavía no está habilitada.'));
document.querySelector('#micButton').addEventListener('click', () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return notify('El dictado requiere Safari o Chrome con reconocimiento de voz disponible.');
  const recognition = new Recognition(); recognition.lang = 'es-CO'; recognition.interimResults = false;
  document.querySelector('#micButton').classList.add('listening');
  recognition.onresult = (event) => { input.value = event.results[0][0].transcript; input.focus(); };
  recognition.onerror = () => notify('No pude reconocer el audio. Revisa el permiso del micrófono.');
  recognition.onend = () => document.querySelector('#micButton').classList.remove('listening'); recognition.start();
});
document.querySelector('#themeButton').setAttribute('aria-label', 'Cambiar tema');
document.querySelector('#historyButton').addEventListener('click', () => { if (!messages.length) return notify('Todavía no hay mensajes en el historial.'); revealConversation(); renderMessages(); });
document.querySelector('#tasksButton').addEventListener('click', () => { hero.classList.add('hidden'); conversation.classList.add('hidden'); taskPanel.classList.remove('hidden'); renderTasks(); });
document.querySelector('#closeTaskPanel').addEventListener('click', () => { taskPanel.classList.add('hidden'); if (!messages.length) hero.classList.remove('hidden'); else { conversation.classList.remove('hidden'); renderMessages(); } });
document.querySelector('#taskForm').addEventListener('submit', (event) => { event.preventDefault(); const taskInput = document.querySelector('#taskInput'); if (taskInput.value.trim()) addTask(taskInput.value.trim()); taskInput.value = ''; });
document.querySelector('#speakerButton')?.addEventListener('click', () => { speaking = !speaking; notify(speaking ? 'Voz activada: leeré mis respuestas en voz alta.' : 'Voz desactivada.'); if (!speaking && supportsSpeech) speechSynthesis.cancel(); });
input.addEventListener('keydown', (event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') form.requestSubmit(); });
renderTasks();
fetch('/api/status').then((response) => response.json()).then((data) => setOnline(Boolean(data.aiConfigured))).catch(() => setOnline(false));
if (messages.length) { revealConversation(); renderMessages(); }
