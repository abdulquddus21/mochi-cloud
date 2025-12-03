import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://qjpqwhwbdpdymxmtaoui.supabase.co',
  'sb_publishable_jvTUUbnAlwPHiy8ZjzPRVQ_eds6l9vF'
);

const BOT_TOKEN = '8540924886:AAGwABne_EeqCqWU0jnyB76LLsOuQcGLUtw';
const API_URL = `https://api.telegram.org/bot${BOT_TOKEN}`;

// Telegramga xabar yuborish
async function sendMessage(chatId, text) {
  await fetch(`${API_URL}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown' }),
  });
}

// /start command
export default async function handler(req, res) {
  const { message } = req.body;
  if (!message) return res.status(200).json({ ok: true });

  const chatId = message.chat.id;
  const username = message.from.username || `user${chatId}`;

  // 6 xonali kod yaratish
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  // Supabase-ga saqlash
  await supabase.from('telegram_logins').upsert({
    telegram_id: chatId,
    username,
    code,
    expires_at: expiresAt,
  }, { onConflict: 'telegram_id' });

  // Telegramga yuborish
  const messageText = `🔐 Kirish kodi: \`${code}\`\n⏰ 5 daqiqa ichida amal qiladi`;
  await sendMessage(chatId, messageText);

  // Javob
  return res.status(200).json({ ok: true });
}
