export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { username } = req.body;

  if (!username?.trim()) {
    return res.status(400).json({ ok: false, error: 'Username kiriting!' });
  }

  const cleanUsername = username.replace('@', '').toLowerCase().trim();

  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!token) {
      return res.status(500).json({ 
        ok: false, 
        error: '.env.local faylida TELEGRAM_BOT_TOKEN yo\'q!' 
      });
    }

    // Chat ID ni topish
    const chatId = global.userChats?.get(cleanUsername);

    if (!chatId) {
      return res.status(404).json({ 
        ok: false, 
        error: `@${cleanUsername} hali botga /start bosmagan!\n\nTelegram'da @Mochi_auth_bot ga /start bosing.` 
      });
    }

    // 6 xonali kod
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Kodni saqlash
    if (!global.authCodes) global.authCodes = new Map();
    
    global.authCodes.set(code, {
      username: cleanUsername,
      chatId,
      timestamp: Date.now(),
      verified: false,
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    // 5 daqiqadan keyin o'chirish
    setTimeout(() => {
      if (global.authCodes.has(code)) {
        global.authCodes.delete(code);
        console.log(`⏱️ Kod muddati tugadi: ${code}`);
      }
    }, 5 * 60 * 1000);

    // Telegram'ga yuborish
    const message = 
      `🔐 *Mochi Cloud*\n\n` +
      `Sizning kodingiz:\n\`${code}\`\n\n` +
      `⏰ 5 daqiqa amal qiladi\n` +
      `🔒 Hech kimga bermang!`;

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown'
      })
    });

    console.log(`✅ Kod yuborildi: @${cleanUsername} -> ${code}`);

    return res.status(200).json({ ok: true });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ 
      ok: false, 
      error: 'Xatolik! Qayta urinib ko\'ring.' 
    });
  }
}