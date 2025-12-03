// Telegram webhook - /start komandasi uchun
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).send('Method not allowed');
  }

  try {
    const update = req.body;

    // /start komandasi
    if (update.message && update.message.text === '/start') {
      const chatId = update.message.chat.id;
      const username = update.message.from.username;
      const firstName = update.message.from.first_name || 'Foydalanuvchi';

      const token = process.env.TELEGRAM_BOT_TOKEN;

      if (!username) {
        // Username yo'q bo'lsa
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: 
              '❌ *Username kerak!*\n\n' +
              'Sizda Telegram username yo\'q.\n\n' +
              '*Qanday qo\'shiladi:*\n' +
              '1. Settings > Edit Profile\n' +
              '2. Username qo\'shing\n' +
              '3. Qayta /start bosing',
            parse_mode: 'Markdown'
          })
        });
      } else {
        // Username va chat_id ni saqlash
        if (!global.userChats) {
          global.userChats = new Map();
        }
        global.userChats.set(username.toLowerCase(), chatId);

        console.log(`✅ Yangi user: @${username} (${chatId})`);

        // Xush kelibsiz xabari
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: 
              `🍵 *Mochi Cloud Auth Bot*\n\n` +
              `Salom ${firstName}! (@${username})\n\n` +
              `✅ Sizning hisobingiz muvaffaqiyatli bog'landi.\n\n` +
              `Endi web saytdan username kiritib login qilishingiz mumkin:\n\n` +
              `🔗 ${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}\n\n` +
              `ℹ️ Kod olish uchun web saytda username kiriting.`,
            parse_mode: 'Markdown'
          })
        });
      }
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).json({ ok: false, error: error.message });
  }

  // CORS uchun
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
}