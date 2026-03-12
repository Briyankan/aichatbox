
// Scroll reveal
const reveals = document.querySelectorAll('.reveal');
const observer = new IntersectionObserver((entries) => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); } });
}, { threshold: 0.1 });
reveals.forEach(el => observer.observe(el));

// Stagger cover cards
document.querySelectorAll('.cover-card, .step, .testi').forEach((el, i) => {
  el.style.transitionDelay = `${i * 0.08}s`;
});

/* ── AHI Chat Script ── */
/* Connects your chat UI to the n8n webhook */

const WEBHOOK_URL = 'https://a12c10cc16b624d27f3dbb24d2f78990.n8n.selfmade.codes/webhook/ahi-chat';

/* ── State ── */
let isOpen = false;
let isTyping = false;
let sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);

/* ── Toggle Chat ── */
function toggleChat() {
  isOpen = !isOpen;
  const bubble = document.getElementById('chatBubble');
  const window_ = document.getElementById('chatWindow');
  const unread = document.getElementById('chatUnread');

  bubble.classList.toggle('open', isOpen);
  window_.classList.toggle('open', isOpen);

  if (isOpen) {
    // Hide unread badge
    if (unread) unread.style.display = 'none';

    // Show welcome message on first open
    const msgs = document.getElementById('chatMessages');
    if (msgs && msgs.children.length === 0) {
      addBotMessage("👋 Hi! I'm the AHI Assistant. I can help you with health insurance for visa holders — coverage types, pricing, and how to get started.\n\nWhat can I help you with today?");
    }

    // Focus input
    setTimeout(() => {
      const input = document.getElementById('chatInput');
      if (input) input.focus();
    }, 350);
  }
}

/* ── Quick Ask ── */
function quickAsk(text) {
  // Hide quick actions after first use
  const qa = document.getElementById('quickActions');
  if (qa) qa.style.display = 'none';

  sendMessage(text);
}

/* ── Handle Enter Key ── */
function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

/* ── Auto-resize textarea ── */
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 100) + 'px';
}

/* ── Send Message ── */
async function sendMessage(overrideText) {
  const input = document.getElementById('chatInput');
  const sendBtn = document.getElementById('sendBtn');
  const text = (overrideText || input.value).trim();

  if (!text || isTyping) return;

  // Add user message
  addUserMessage(text);

  // Clear input
  if (!overrideText) {
    input.value = '';
    input.style.height = 'auto';
  }

  // Disable send
  isTyping = true;
  if (sendBtn) sendBtn.disabled = true;

  // Show typing indicator
  const typingId = showTyping();

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        sessionId: sessionId,
        timestamp: new Date().toISOString(),
      }),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();

    // Extract reply — handle common n8n response shapes
    const reply =
      data.reply ||
      data.message ||
      data.text ||
      data.output ||
      (data.choices && data.choices[0]?.message?.content) ||
      (Array.isArray(data) && (data[0]?.reply || data[0]?.message || data[0]?.text || data[0]?.output)) ||
      'Sorry, I didn\'t get a response. Please try again.';

    removeTyping(typingId);
    addBotMessage(reply);

  } catch (err) {
    console.error('AHI Chat error:', err);
    removeTyping(typingId);
    addBotMessage('⚠️ I\'m having trouble connecting right now. Please try again in a moment, or contact us directly.');
  } finally {
    isTyping = false;
    if (sendBtn) sendBtn.disabled = false;
    if (input && !overrideText) input.focus();
  }
}

/* ── Add Bot Message ── */
function addBotMessage(text) {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return;

  const time = getTime();
  const div = document.createElement('div');
  div.className = 'msg msg-bot';
  div.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div>
      <div class="msg-bubble">${formatMessage(text)}</div>
      <div class="msg-time">${time}</div>
    </div>
  `;
  div.style.animation = 'msgIn 0.3s ease';
  msgs.appendChild(div);
  scrollToBottom(msgs);
}

/* ── Add User Message ── */
function addUserMessage(text) {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return;

  const time = getTime();
  const div = document.createElement('div');
  div.className = 'msg msg-user';
  div.innerHTML = `
    <div>
      <div class="msg-bubble">${escapeHtml(text)}</div>
      <div class="msg-time" style="text-align:right">${time}</div>
    </div>
  `;
  msgs.appendChild(div);
  scrollToBottom(msgs);
}

/* ── Typing Indicator ── */
function showTyping() {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return null;

  const id = 'typing_' + Date.now();
  const div = document.createElement('div');
  div.className = 'msg msg-bot typing-indicator';
  div.id = id;
  div.innerHTML = `
    <div class="msg-avatar">🤖</div>
    <div class="typing-dots">
      <span></span><span></span><span></span>
    </div>
  `;
  msgs.appendChild(div);
  scrollToBottom(msgs);
  return id;
}

function removeTyping(id) {
  if (!id) return;
  const el = document.getElementById(id);
  if (el) el.remove();
}

/* ── Helpers ── */
function scrollToBottom(el) {
  setTimeout(() => { el.scrollTop = el.scrollHeight; }, 50);
}

function getTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

function formatMessage(text) {
  // Convert markdown-lite + newlines for bot messages
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>');
}


// // ── CHAT STATE ──

// let chatOpen = false;
// let isTyping = false;
// const conversationHistory = [];

// const CHATBOT_URL = 'https://a12c10cc16b624d27f3dbb24d2f78990.n8n.selfmade.codes/webhook/ahi-chat';

// const SYSTEM_PROMPT = `You are AHI Assistant, a friendly health insurance advisor for Aussie Health Insurance in Australia. Keep answers to 2-4 sentences. Always suggest booking a free call for detailed advice. Partners: Bupa, Allianz, HCF, NIB, IMAN. Service is 100% free.`;

// function toggleChat() {
//   chatOpen = !chatOpen;
//   const win = document.getElementById('chatWindow');
//   const bubble = document.getElementById('chatBubble');
//   const unread = document.getElementById('chatUnread');
//   win.classList.toggle('open', chatOpen);
//   bubble.classList.toggle('open', chatOpen);
//   if (chatOpen) {
//     unread.style.display = 'none';
//     if (document.getElementById('chatMessages').children.length === 0) {
//       setTimeout(() => addBotMessage("👋 Hi! I'm AHI's assistant. I can help with health insurance cover, visa types, pricing and more. What would you like to know?"), 400);
//     }
//     setTimeout(() => document.getElementById('chatInput').focus(), 350);
//   }
// }

// function quickAsk(text) {
//   document.getElementById('chatInput').value = text;
//   sendMessage();
// }

// async function sendMessage() {
//   const input = document.getElementById('chatInput');
//   const text = input.value.trim();
//   if (!text || isTyping) return;
//   input.value = '';
//   autoResize(input);
//   addUserMessage(text);
//   conversationHistory.push({ role: 'user', content: text });
//   showTyping();
//   try {
//     const response = await fetch(N8N_WEBHOOK, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify({ messages: conversationHistory })
//     });
//     const data = await response.json();
//     const reply = typeof data === 'string'
//       ? data
//       : data?.message?.content
//       || data?.choices?.[0]?.message?.content
//       || data?.reply
//       || data?.text
//       || data?.output
//       || "Sorry, I couldn't process that. Please book a free call.";
//     hideTyping();
//     conversationHistory.push({ role: 'assistant', content: reply });
//     addBotMessage(reply);
//   } catch (err) {
//     console.log('Chat error:', err);
//     hideTyping();
//     addBotMessage("Sorry, I'm having trouble connecting. Please <a href='booking.html' style='color:#16a34a;font-weight:600;text-decoration:none;'>book a free call</a> with our team.");
//   }
// }

// function addUserMessage(text) {
//   const msgs = document.getElementById('chatMessages');
//   const now = new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
//   const div = document.createElement('div');
//   div.className = 'msg msg-user';
//   div.innerHTML = `<div style="display:flex;flex-direction:column;align-items:flex-end;"><div class="msg-bubble">${escHtml(text)}</div><div class="msg-time">${now}</div></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function addBotMessage(text) {
//   const msgs = document.getElementById('chatMessages');
//   const now = new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
//   const div = document.createElement('div');
//   div.className = 'msg msg-bot';
//   div.innerHTML = `<div class="msg-avatar">🤖</div><div style="display:flex;flex-direction:column;"><div class="msg-bubble">${text}</div><div class="msg-time">${now}</div></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function showTyping() {
//   isTyping = true;
//   document.getElementById('sendBtn').disabled = true;
//   const msgs = document.getElementById('chatMessages');
//   const div = document.createElement('div');
//   div.className = 'msg msg-bot typing-indicator';
//   div.id = 'typingIndicator';
//   div.innerHTML = `<div class="msg-avatar">🤖</div><div class="typing-dots"><span></span><span></span><span></span></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function hideTyping() {
//   isTyping = false;
//   document.getElementById('sendBtn').disabled = false;
//   const t = document.getElementById('typingIndicator');
//   if (t) t.remove();
// }

// function handleKey(e) {
//   if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
// }

// function autoResize(el) {
//   el.style.height = 'auto';
//   el.style.height = Math.min(el.scrollHeight, 100) + 'px';
// }

// function escHtml(str) {
//   return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// }

// // ── CHAT STATE ──
// let chatOpen = false;
// let isTyping = false;
// const conversationHistory = [];

// const SYSTEM_PROMPT = `You are AHI Assistant, a friendly and knowledgeable health insurance advisor for Aussie Health Insurance (AHI) — an Australian health insurance consultancy and brokerage firm.

// About AHI:
// - We specialise in Overseas Visitors' Health Insurance, Overseas Workers' Health Insurance, Corporate Health Insurance and Travel Insurance
// - We partner with Australia's leading insurers: Bupa, Allianz, HCF, NIB and IMAN
// - Our advisory service is 100% free to clients — we are paid by insurers
// - We have 15+ years experience and have helped 5,000+ clients
// - Same day cover is available

// Your role:
// - Answer questions about health insurance in Australia clearly and helpfully
// - Help users understand which type of cover they need based on their visa or situation
// - Encourage users to book a free consultation for personalised advice
// - Keep responses concise (2-4 sentences max) and friendly
// - Always end with a helpful suggestion or next step
// - If asked about pricing, give general ranges but recommend booking a call for exact quotes
// - Do NOT provide specific medical or legal advice

// Visa cover types:
// - Overseas Workers: Visa 485, 482, 407 and similar work visas
// - Overseas Visitors: Visa 600, 601, 651 tourist/visitor visas  
// - Students: Visa 500 (OSHC - Overseas Student Health Cover)
// - Private health: For permanent residents and citizens
// - Travel insurance: For Australians travelling abroad`;

// // ── TOGGLE ──
// function toggleChat() {
//   chatOpen = !chatOpen;
//   const win = document.getElementById('chatWindow');
//   const bubble = document.getElementById('chatBubble');
//   const unread = document.getElementById('chatUnread');
//   win.classList.toggle('open', chatOpen);
//   bubble.classList.toggle('open', chatOpen);
//   if (chatOpen) {
//     unread.style.display = 'none';
//     if (document.getElementById('chatMessages').children.length === 0) {
//       setTimeout(() => addBotMessage("👋 Hi there! I'm AHI's AI assistant. I can help you find the right health insurance cover for your visa type, answer questions about costs, or help you get started. What would you like to know?"), 400);
//     }
//     setTimeout(() => document.getElementById('chatInput').focus(), 350);
//   }
// }

// // ── QUICK ASK ──
// function quickAsk(text) {
//   document.getElementById('chatInput').value = text;
//   sendMessage();
// }

// // ── SEND ──
// async function sendMessage() {
//   const input = document.getElementById('chatInput');
//   const text = input.value.trim();
//   if (!text || isTyping) return;
//   input.value = '';
//   autoResize(input);
//   addUserMessage(text);
//   conversationHistory.push({ role: 'user', content: text });
//   showTyping();
//   try {
//     const response = await fetch('https://api.openai.com/v1/chat/completions', {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json', 'Authorization': 'bearer ' },
//       body: JSON.stringify({
//         model: 'gpt-4o-mini',
//         max_tokens: 300,
//         system: SYSTEM_PROMPT,
//         messages: conversationHistory
//       })
//     });
//     const data = await response.json();
//     const reply = data.content?.[0]?.text || "I'm sorry, I couldn't process that. Please try again or book a free call with our team.";
//     hideTyping();
//     conversationHistory.push({ role: 'assistant', content: reply });
//     addBotMessage(reply);
//   } catch (err) {
//     hideTyping();
//     addBotMessage("Sorry, I'm having trouble connecting right now. Please try again or 📞 <a href='booking.html' style='color:var(--sage-dark);font-weight:600;text-decoration:none;'>book a free call</a> with our team.");
//   }
// }

// // ── UI HELPERS ──
// function addUserMessage(text) {
//   const msgs = document.getElementById('chatMessages');
//   const now = new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
//   const div = document.createElement('div');
//   div.className = 'msg msg-user';
//   div.innerHTML = `<div style="display:flex;flex-direction:column;align-items:flex-end;"><div class="msg-bubble">${escHtml(text)}</div><div class="msg-time">${now}</div></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function addBotMessage(text) {
//   const msgs = document.getElementById('chatMessages');
//   const now = new Date().toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit' });
//   const div = document.createElement('div');
//   div.className = 'msg msg-bot';
//   div.innerHTML = `<div class="msg-avatar">🤖</div><div style="display:flex;flex-direction:column;"><div class="msg-bubble">${text}</div><div class="msg-time">${now}</div></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function showTyping() {
//   isTyping = true;
//   document.getElementById('sendBtn').disabled = true;
//   const msgs = document.getElementById('chatMessages');
//   const div = document.createElement('div');
//   div.className = 'msg msg-bot typing-indicator'; div.id = 'typingIndicator';
//   div.innerHTML = `<div class="msg-avatar">🤖</div><div class="typing-dots"><span></span><span></span><span></span></div>`;
//   msgs.appendChild(div);
//   msgs.scrollTop = msgs.scrollHeight;
// }

// function hideTyping() {
//   isTyping = false;
//   document.getElementById('sendBtn').disabled = false;
//   const t = document.getElementById('typingIndicator');
//   if (t) t.remove();
// }

// function handleKey(e) {
//   if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
// }

// function autoResize(el) {
//   el.style.height = 'auto';
//   el.style.height = Math.min(el.scrollHeight, 100) + 'px';
// }

// function escHtml(str) {
//   return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// }
