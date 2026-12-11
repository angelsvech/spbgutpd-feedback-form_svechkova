const LIMITS = { name: 60, email: 120, message: 1500 };

function json(res, status, data) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.json(data);
}

function normalize(value, maxLength) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return json(res, 405, { error: "Используйте POST-запрос." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return json(res, 403, { error: "Запрос с другого сайта запрещён." });
      }
    } catch {
      return json(res, 403, { error: "Некорректный источник запроса." });
    }
  }

  if (!(req.headers["content-type"] || "").includes("application/json")) {
    return json(res, 415, { error: "Ожидается JSON." });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json(res, 400, { error: "Некорректные данные формы." });
  }

  // Honeypot: заполненное скрытое поле указывает на простого бота.
  if (normalize(body.website, 200)) {
    return json(res, 200, { message: "Сообщение успешно отправлено." });
  }

  const name = normalize(body.name, LIMITS.name);
  const email = normalize(body.email, LIMITS.email).toLowerCase();
  const message = normalize(body.message, LIMITS.message);

  if (name.length < 2) return json(res, 400, { error: "Имя должно содержать минимум 2 символа." });
  if (!isEmail(email)) return json(res, 400, { error: "Укажите корректный адрес электронной почты." });
  if (message.length < 10) return json(res, 400, { error: "Сообщение должно содержать минимум 10 символов." });

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    console.error("Telegram environment variables are missing");
    return json(res, 500, { error: "Сервис отправки пока не настроен." });
  }

  const sentAt = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium", timeStyle: "medium", timeZone: "Europe/Moscow"
  }).format(new Date());

  const telegramText = [
    "Новое обращение с сайта СПбГУПТД",
    "",
    `Имя: ${name}`,
    `Email: ${email}`,
    "",
    "Сообщение:",
    message,
    "",
    `Время: ${sentAt}`
  ].join("\n");

  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: telegramText })
    });
    const telegramResult = await telegramResponse.json().catch(() => null);
    if (!telegramResponse.ok || !telegramResult?.ok) {
      console.error("Telegram API rejected the message", telegramResult?.description || "Unknown error");
      return json(res, 502, { error: "Telegram не принял сообщение. Проверьте настройки бота." });
    }
  } catch (error) {
    console.error("Telegram request failed", error instanceof Error ? error.message : "Unknown error");
    return json(res, 502, { error: "Не удалось связаться с сервисом отправки." });
  }

  return json(res, 200, { message: "Спасибо! Сообщение отправлено администратору в Telegram." });
}
