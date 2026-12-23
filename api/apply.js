const limits = new Map();
export default async function apply(req, res) {
  const reply = (status) => {
    res.statusCode = status;
    res.end();
  };
  if (req.method !== "POST") return reply(405);
  if (!req.headers["content-type"]?.startsWith("application/json"))
    return reply(415);
  let data = req.body;
  if (!data) {
    let raw = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      raw += part;
      if (raw.length > 10000) return reply(413);
    }
    try {
      data = JSON.parse(raw);
    } catch {
      return reply(400);
    }
  }
  const { type, name, contact, role, url, details } = data || {};
  const valid = (v, min, max) =>
    typeof v === "string" && v.trim().length >= min && v.length <= max;
  if (
    !["join", "project"].includes(type) ||
    !valid(name, 2, 70) ||
    !valid(contact, 5, 120) ||
    !/^(@[a-zA-Z0-9_]{4,32}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(contact) ||
    !valid(details, 10, 1500)
  )
    return reply(400);
  const lines = [type === "join" ? "В команду" : "Новый проект", name, contact];
  if (type === "join") {
    if (
      !valid(role, 2, 80) ||
      !valid(url, 8, 400) ||
      !URL.canParse(url) ||
      !/^https?:\/\//i.test(url)
    )
      return reply(400);
    lines.push(role, url);
  }
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chat_id } = process.env;
  if (!token || !chat_id) return reply(503);
  const ip = req.headers["x-vercel-forwarded-for"] || req.socket.remoteAddress;
  const now = Date.now();
  for (const [key, item] of limits) if (item.until < now) limits.delete(key);
  const item = limits.get(ip) || { until: now + 60000, count: 0 };
  limits.set(ip, item);
  if (++item.count > 5) return reply(429);
  try {
    const result = await fetch(
      "https://api.telegram.org/bot" + token + "/sendMessage",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id,
          text: [...lines, details].join("\n"),
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(9000),
      },
    );
    return reply(result.ok && (await result.json()).ok ? 200 : 502);
  } catch {
    return reply(502);
  }
}
