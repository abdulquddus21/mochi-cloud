export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { code } = req.body;

  if (!code || code.length !== 6) {
    return res.status(400).json({ 
      ok: false, 
      error: 'Kod 6 xonali bo\'lishi kerak!' 
    });
  }

  try {
    if (!global.authCodes?.has(code)) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Kod noto\'g\'ri yoki muddati tugagan!' 
      });
    }

    const authData = global.authCodes.get(code);

    // Muddatni tekshirish
    if (Date.now() > authData.expiresAt) {
      global.authCodes.delete(code);
      return res.status(400).json({ 
        ok: false, 
        error: 'Kod muddati tugagan!' 
      });
    }

    // Ishlatilganmi?
    if (authData.verified) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Bu kod allaqachon ishlatilgan!' 
      });
    }

    // Tasdiqlash
    authData.verified = true;
    console.log(`✅ Login: @${authData.username}`);

    // Kodni o'chirish
    setTimeout(() => global.authCodes.delete(code), 1000);

    return res.status(200).json({ 
      ok: true, 
      user: { username: authData.username }
    });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ 
      ok: false, 
      error: 'Xatolik!' 
    });
  }
}