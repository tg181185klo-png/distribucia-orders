const log = document.querySelector('#chatLog');
const form = document.querySelector('#chatForm');
const input = document.querySelector('#chatInput');

function addMessage(role, text) {
  const item = document.createElement('div');
  item.className = `chat-message is-${role}`;
  item.textContent = text;
  log.appendChild(item);
  log.scrollTop = log.scrollHeight;
}

async function ask(question) {
  addMessage('user', question);
  addMessage('pending', 'ვამოწმებ მონაცემებს…');
  const pending = log.lastElementChild;
  try {
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const payload = await response.json().catch(() => ({}));
    pending.textContent = payload.answer || payload.error || 'პასუხი ვერ მივიღე.';
    pending.className = 'chat-message is-bot';
  } catch (error) {
    pending.textContent = 'კავშირი ვერ შედგა. სცადე კიდევ.';
    pending.className = 'chat-message is-bot';
  }
}

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;
  input.value = '';
  ask(question);
});

document.querySelectorAll('[data-question]').forEach((button) => {
  button.addEventListener('click', () => ask(button.getAttribute('data-question')));
});
