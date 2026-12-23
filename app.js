const $ = (s) => document.querySelector(s);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canvas = $("canvas"),
  ctx = canvas.getContext("2d");
let w,
  h,
  x = 0,
  y = 0,
  last = 0;
const stars = Array.from({ length: 460 }, () => [
  Math.random(),
  Math.random(),
  Math.random(),
  Math.random() * 7,
]);
function resize() {
  w = canvas.width = canvas.clientWidth;
  h = canvas.height = canvas.clientHeight;
  draw(0);
}
function draw(t) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "white";
  for (const [a, b, r, p] of stars) {
    const u = a * w + x * r * 22,
      v = b * h + y * r * 18;
    ctx.globalAlpha = 0.48 + 0.32 * Math.sin(p + t * 0.0015);
    ctx.beginPath();
    ctx.arc(u, v, r * r * 1.25 + 0.28, 0, 7);
    ctx.fill();
    if (r > 0.98) {
      ctx.fillRect(u - 6, v, 12, 0.75);
      ctx.fillRect(u, v - 6, 0.75, 12);
    }
  }
  const z = (t % 6100) / 1400;
  if (z > 0 && z < 1) {
    ctx.globalAlpha = Math.sin(z * Math.PI);
    const u = w * (0.95 - z * 0.33),
      v = h * (0.04 + z * 0.31);
    const g = ctx.createLinearGradient(u, v, u + 105, v - 55);
    g.addColorStop(0, "white");
    g.addColorStop(1, "transparent");
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.lineTo(u + 105, v - 55);
    ctx.stroke();
  }
}
resize();
addEventListener("resize", resize);
if (!reduced) {
  addEventListener("pointermove", (e) => {
    x = e.clientX / w - 0.5;
    y = e.clientY / h - 0.5;
  });
  function frame(t) {
    if (t - last > 32 && scrollY < h && !$("dialog[open]")) {
      draw(t);
      last = t;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const observer = new IntersectionObserver((items) =>
    items.forEach((item) => {
      if (item.isIntersecting) {
        item.target.classList.add("show");
        observer.unobserve(item.target);
      }
    }),
  );
  document
    .querySelectorAll("h2,article,.gallery")
    .forEach((el) => observer.observe(el));
}
let audio;
$("#audio").onclick = async (e) => {
  const button = e.currentTarget;
  if (!audio) {
    audio = new AudioContext();
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.035, audio.currentTime + 2);
    gain.connect(audio.destination);
    for (const hz of [110, 164.81, 220, 220.4, 329.63]) {
      const osc = audio.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start();
    }
  } else if (audio.state === "running") await audio.suspend();
  else await audio.resume();
  const on = audio.state === "running";
  button.setAttribute("aria-pressed", on);
  button.lastChild.textContent = on ? " Звук вкл" : " Звук выкл";
};
const menu = $("#menu");
function toggle(open) {
  $("nav").classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "×" : "☰";
}
menu.onclick = () => toggle(!$("nav").classList.contains("open"));
document.addEventListener("click", (e) => {
  if (e.target !== menu) toggle(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggle(false);
});
const gallery = $(".gallery");
for (const i of [5, 0, 6, 4, 3, 1, 2]) {
  const img = new Image();
  img.loading = "lazy";
  img.src = "./" + i + ".webp";
  img.alt = "SPACEZ на хакатоне — фото " + (i + 1);
  gallery.append(img);
}
document.querySelectorAll(".controls button").forEach(
  (btn, i) =>
    (btn.onclick = () => {
      const max = gallery.scrollWidth - gallery.clientWidth;
      const step = gallery.firstChild.offsetWidth + 16;
      gallery.scrollTo({
        left: i
          ? gallery.scrollLeft >= max - 2
            ? 0
            : gallery.scrollLeft + step
          : gallery.scrollLeft < 2
            ? max
            : gallery.scrollLeft - step,
        behavior: reduced ? "instant" : "smooth",
      });
    }),
);
const dialog = $("dialog"),
  form = $("form"),
  statusText = $("[role=status]");
$("#close").onclick = () => dialog.close();
let type,
  pending = false;
document.querySelectorAll("[data-form]").forEach(
  (btn) =>
    (btn.onclick = () => {
      if (!pending) {
        if (type !== btn.dataset.form) form.reset();
        type = btn.dataset.form;
        const join = type === "join";
        $("#title").textContent = join
          ? "Вступить в команду"
          : "Обсудить проект";
        $("#question").textContent = join
          ? "Почему хотите к нам?"
          : "Что нужно сделать?";
        $("fieldset").hidden = $("fieldset").disabled = !join;
        form.hidden = false;
        statusText.textContent = "";
      }
      dialog.showModal();
    }),
);
form.onsubmit = async (e) => {
  e.preventDefault();
  if (pending) return;
  const data = Object.fromEntries(new FormData(form));
  for (const key in data) data[key] = data[key].trim();
  pending = true;
  form.querySelector("button").disabled = true;
  statusText.textContent = "Отправляем…";
  try {
    const res = location.hostname.endsWith(".github.io")
      ? { status: 503 }
      : await fetch("/api/apply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...data, type }),
          signal: AbortSignal.timeout(14000),
        });
    if (res.status === 200) {
      form.reset();
      form.hidden = true;
      statusText.textContent =
        "Заявка отправлена! Свяжемся с вами по указанному контакту.";
    } else
      statusText.textContent =
        {
          400: "Проверьте поля и длину текста.",
          429: "Слишком много попыток. Попробуйте через минуту.",
          503: "Приём заявок временно отключён. Загляните в наш Telegram.",
        }[res.status] || "Не удалось отправить. Попробуйте ещё раз.";
  } catch {
    statusText.textContent =
      "Нет подтверждения отправки. Проверьте соединение.";
  } finally {
    pending = false;
    form.querySelector("button").disabled = false;
  }
};
const viewer = $("#viewer"),
  shot = $(".zoom img");
let screenIndex = 0,
  activeProject;
function showScreen(index) {
  screenIndex = index;
  const key = activeProject.dataset.key;
  shot.classList.remove("large");
  shot.src = "./" + key + (index ? "2" : "") + ".png";
  shot.alt = activeProject.querySelector("img").alt + " — экран " + (index + 1);
  $("#viewer span").textContent = (index ? "02" : "01") + " / 02";
}
document.querySelectorAll(".screen").forEach(
  (button) =>
    (button.onclick = () => {
      activeProject = button;
      $("#viewer strong").textContent = button.querySelector("img").alt;
      $("#viewer a").href = button.closest("article").querySelector("a").href;
      showScreen(0);
      viewer.showModal();
    }),
);
$("#viewer button").onclick = () => viewer.close();
viewer
  .querySelectorAll(".bar:last-child button")
  .forEach((b) => (b.onclick = () => showScreen(1 - screenIndex)));
viewer.onkeydown = (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight")
    showScreen(1 - screenIndex);
};
shot.onclick = () => shot.classList.toggle("large");
