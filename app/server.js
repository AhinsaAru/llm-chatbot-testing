const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const API_KEY = process.env.GOOGLE_API_KEY;
const MODEL = process.env.MODEL || 'gemini-3.5-flash-lite';
const PORT = process.env.PORT || 3000;
const SYSTEM_PROMPT = fs.readFileSync(
  path.join(__dirname, '..', 'prompts', 'shopbot_v2.txt'),
  'utf8'
);

// Limits that protect the free Gemini quota
const MAX_MESSAGE_LENGTH = 500;
const PER_IP_PER_MINUTE = 10;
const DAILY_LIMIT = 300;

const ipHits = new Map();
let dayKey = new Date().toDateString();
let dayCount = 0;

function rateLimited(ip) {
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= PER_IP_PER_MINUTE) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

function overDailyLimit() {
  const today = new Date().toDateString();
  if (today !== dayKey) {
    dayKey = today;
    dayCount = 0;
  }
  dayCount += 1;
  return dayCount > DAILY_LIMIT;
}

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/chat', async (req, res) => {
  const message = req.body && req.body.message;
  if (typeof message !== 'string' || message.trim() === '') {
    return res.status(400).json({ error: 'Please send a message.' });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ error: 'Message is too long (max 500 characters).' });
  }
  if (rateLimited(req.ip)) {
    return res.status(429).json({ error: 'Too many messages. Please wait a minute.' });
  }
  if (overDailyLimit()) {
    return res.status(429).json({ error: 'Daily limit reached. Please try again tomorrow.' });
  }
  if (!API_KEY) {
    return res.status(500).json({ error: 'Server is missing its API key.' });
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: message }] }],
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      const status = response.status === 503 || response.status === 429 ? 503 : 502;
      return res.status(status).json({ error: 'The model is busy. Please try again.' });
    }
    const parts = data.candidates?.[0]?.content?.parts || [];
    const reply = parts.map((p) => p.text || '').join('').trim();
    if (!reply) {
      return res.status(502).json({ error: 'The model returned no answer.' });
    }
    res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err.message);
    res.status(500).json({ error: 'Something went wrong.' });
  }
});

app.listen(PORT, () => console.log(`ShopBot running on port ${PORT}`));