import { useEffect } from 'react';
import '../pages/styles.css'

// GLOBAL STORAGE
if (typeof window === 'undefined') {
  global.authCodes = global.authCodes || new Map();
  global.userChats = global.userChats || new Map();
  global.botStarted = global.botStarted || false;
}

// TELEGRAM BOT POLLING FUNKSIYASI
async function startTelegramBot() {
  if (global.botStarted) return;
  global.botStarted = true;

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error('❌ TELEGRAM_BOT_TOKEN topilmadi!');
    return;
  }

  console.log('🤖 Bot ishga tushyapti...');

  let offset = 0;

  const poll = async () => {
    try {
      const res = await fetch(
        `https://api.telegram.org/bot${token}/getUpdates?offset=${offset}&timeout=30`
      );
      const data = await res.json();

      if (data.ok && data.result.length > 0) {
        for (const update of data.result) {
          offset = update.update_id + 1;

          // /start komandasi
          if (update.message?.text === '/start') {
            const chatId = update.message.chat.id;
            const username = update.message.from.username;
            const firstName = update.message.from.first_name || 'Foydalanuvchi';

            if (!username) {
              await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: chatId,
                  text: '❌ Sizda username yo\'q!\n\nSettings > Edit Profile dan username qo\'shing.'
                })
              });
              continue;
            }

            // Username va chatId ni saqlash
            global.userChats.set(username.toLowerCase(), chatId);
            console.log(`✅ User qo'shildi: @${username}`);

            // Javob yuborish
            await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: chatId,
                text: 
                  `🍵 *Mochi Cloud*\n\n` +
                  `Salom ${firstName}!\n\n` +
                  `✅ Hisobingiz bog'landi (@${username})\n\n` ,
                parse_mode: 'Markdown'
              })
            });
          }
        }
      }

      // Keyingi polling
      setTimeout(poll, 100);
    } catch (error) {
      console.error('Polling error:', error);
      setTimeout(poll, 5000);
    }
  };

  poll();
}

// SERVER-SIDE da botni ishga tushirish
if (typeof window === 'undefined') {
  startTelegramBot();
}

export default function App({ Component, pageProps }) {
  useEffect(() => {
    console.log('🚀 Mochi Auth ishga tushdi!');
  }, []);

  return <Component {...pageProps} />;
}