const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) throw Error("Заполните TELEGRAM_BOT_TOKEN в .env");
try {
  const res = await fetch("https://api.telegram.org/bot" + token + "/getUpdates", {
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!data.ok) throw Error();
  const starts = data.result.filter(({message:m}) =>
    m?.chat.type === "private" && m.text === "/start");
  if (!starts.length) console.log("Напишите боту /start и повторите.");
  for (const {message:m} of starts)
    console.log(m.chat.username || m.chat.first_name, m.chat.id);
} catch {
  console.error("Не удалось получить обновления. Проверьте токен, сеть и настройки webhook.");
  process.exitCode = 1;
}
