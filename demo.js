const $ = selector => document.querySelector(selector);
const icon = (button, id, label) => {
  button.querySelector('use').setAttribute('href', '#' + id);
  button.setAttribute('aria-label', label);
  button.title = label;
};

const menu = $('#menu');
const menuButton = $('.menu-button');
function toggleMenu(open) {
  menu.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.addEventListener('click', () => {
  const open = !menu.classList.contains('open');
  toggleMenu(open);
  if (open) menu.querySelector('a').focus({ preventScroll: true });
});
document.addEventListener('click', event => {
  if (!menuButton.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    toggleMenu(false);
    menuButton.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('header')) toggleMenu(false);
});

const track = $('.track');
for (const item of track.querySelectorAll('div > span')) {
  item.insertAdjacentHTML('beforeend', '<svg class="divider"><use href="#spark"/></svg>');
}
track.append(track.firstElementChild.cloneNode(true));

const motion = $('.motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function updateMotionLabel() {
  const paused = document.body.classList.contains('paused');
  icon(motion, paused ? 'play' : 'pause', paused ? labels.resume : labels.stop);
}
motion.addEventListener('click', () => {
  const paused = document.body.classList.toggle('paused');
  updateMotionLabel();
  if (paused) setPlaying(false);
});

// Los dos reproductores comparten una sola línea de tiempo y el mismo fotograma.
const second = $('.player').cloneNode(true);
second.id = 'peer-preview';
second.hidden = true;
second.querySelector('h3').textContent = 'Their screen';
second.querySelector('h3').dataset.es = 'La otra pantalla';
$('.screens').append(second);
const preview = $('.peer-toggle');
const sidebar = $('#demo-sidebar');
const openChat = $('.open-chat');
const closeChat = $('.close-chat');
const narrowScreen = matchMedia('(max-width: 640px)');

function togglePreview(open) {
  second.hidden = !open;
  preview.setAttribute('aria-pressed', String(open));
  if (open && narrowScreen.matches) toggleChat(false);
}
function toggleChat(open) {
  if (open && narrowScreen.matches) togglePreview(false);
  sidebar.hidden = !open;
  openChat.hidden = open;
  if (open) chatLog.scrollTop = chatLog.scrollHeight;
}
preview.onclick = () => togglePreview(second.hidden);
narrowScreen.addEventListener('change', () => {
  if (narrowScreen.matches && !sidebar.hidden) togglePreview(false);
});
openChat.onclick = () => {
  toggleChat(true);
  closeChat.focus({ preventScroll: true });
};
closeChat.onclick = () => {
  toggleChat(false);
  openChat.focus({ preventScroll: true });
};
sidebar.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeChat.click();
});
const players = Array.from(document.querySelectorAll('.player'), el => {
  el.setAttribute('role', 'group');
  return {
    el,
    canvas: el.querySelector('canvas'),
    play: el.querySelector('.play'),
    time: el.querySelector('.time'),
    position: el.querySelector('input'),
    speed: el.querySelector('.speed')
  };
});
const [first, other] = players;
const ctx = first.canvas.getContext('2d');
const copy = other.canvas.getContext('2d');
const duration = Number(first.position.max);
let seconds = 6, speed = 1, playing = false, inView = false, previous, frame;
let started = false;
const ink = '#0a0a0a';
const red = '#e50914';

const languages = document.querySelectorAll('.languages button');
const storageKey = 'chat2peer.presentation.language';
const messages = {
  en: {
    play: 'Play', pause: 'Pause', stop: 'Pause animations', resume: 'Resume animations',
    speed: 'Change speed, currently ', both: ' on both screens',
    synced: 'In sync', paused: 'Paused', typing: 'Alex is typing…',
    replies: ['Look at that planet! 🪐', 'Wait for the next scene 👀', 'This is my favorite part! ✨']
  },
  es: {
    play: 'Reproducir', pause: 'Pausar', stop: 'Pausar animaciones', resume: 'Reanudar animaciones',
    speed: 'Cambiar velocidad, actual ', both: ' en las dos pantallas',
    synced: 'En sincronía', paused: 'En pausa', typing: 'Alex está escribiendo…',
    replies: ['¡Mira ese planeta! 🪐', 'Espera a la próxima escena 👀', '¡Esta es mi parte favorita! ✨']
  }
};
let labels;
const chatLog = $('.chat-log');
const composer = $('.composer');
const message = composer.querySelector('input');
const send = composer.querySelector('button');
const activity = $('.chat-activity [role=status]');
let replyTimer, activityTimer, replyIndex = 0;

function stamp(bubble) {
  bubble.dataset.sentAt ??= new Date().toISOString();
  bubble.dataset.time = new Date(bubble.dataset.sentAt).toLocaleTimeString(document.documentElement.lang, {
    hour: '2-digit', minute: '2-digit'
  });
}

function addBubble(text, type) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble ' + type;
  bubble.textContent = text;
  if (type !== 'writing') stamp(bubble);
  chatLog.append(bubble);
  if (chatLog.childElementCount > 60) chatLog.firstElementChild.remove();
  chatLog.scrollTop = chatLog.scrollHeight;
  return bubble;
}

message.addEventListener('input', () => { send.disabled = !message.value.trim(); });
composer.addEventListener('submit', event => {
  event.preventDefault();
  const text = message.value.trim();
  if (!text) return;
  clearTimeout(replyTimer);
  chatLog.querySelector('.writing')?.remove();
  addBubble(text, 'mine');
  message.value = '';
  send.disabled = true;
  message.focus({ preventScroll: true });
  const writing = addBubble(labels.typing, 'writing');
  replyTimer = setTimeout(() => {
    writing.remove();
    const index = replyIndex++ % labels.replies.length;
    addBubble(labels.replies[index], 'reply').dataset.reply = index;
  }, 1100);
});

function showActivity(text) {
  clearTimeout(activityTimer);
  activity.textContent = text || (playing ? labels.synced : labels.paused) + ' · ' + first.speed.textContent;
  if (text) activityTimer = setTimeout(() => showActivity(), 2600);
}

// El HTML contiene la versión inglesa. Conservamos los textos originales al cambiar de idioma.
const translations = [];
for (const [attr, property] of [
  ['data-es', 'textContent'],
  ['data-es-label', 'ariaLabel'],
  ['data-es-placeholder', 'placeholder'],
  ['data-es-description', 'content']
]) {
  for (const el of document.querySelectorAll('[' + attr + ']')) {
    translations.push({ el, property, en: el[property], es: el.getAttribute(attr) });
  }
}

function setLanguage(lang) {
  document.documentElement.lang = lang;
  labels = messages[lang];
  for (const item of translations) item.el[item.property] = item[lang];
  chatLog.querySelectorAll('.bubble:not(.writing)').forEach(stamp);
  document.querySelectorAll('[data-effect]').forEach(button => button.title = button.ariaLabel);
  for (const button of languages) button.setAttribute('aria-pressed', String(button.lang === lang));
  for (const {el} of players) el.setAttribute('aria-label', el.querySelector('h3').textContent);
  chatLog.querySelectorAll('[data-reply]').forEach(bubble => {
    bubble.textContent = labels.replies[bubble.dataset.reply];
  });
  const writing = chatLog.querySelector('.writing');
  if (writing) writing.textContent = labels.typing;
  document.querySelectorAll('.scene .badge').forEach(badge => badge.remove());
  updateMotionLabel();
  updateControls();
}

const url = new URL(location.href);
let language = url.searchParams.get('lang');
if (language !== 'en' && language !== 'es') {
  try { language = localStorage.getItem(storageKey); } catch { /* Almacenamiento desactivado */ }
}
setLanguage(language === 'es' ? 'es' : 'en');
for (const button of languages) {
  button.addEventListener('click', () => {
    setLanguage(button.lang);
    try { localStorage.setItem(storageKey, button.lang); } catch { /* Solo esta visita */ }
    if (location.protocol !== 'file:') {
      const current = new URL(location.href);
      current.searchParams.set('lang', button.lang);
      history.replaceState(null, '', current);
    }
  });
}

function oval(x, y, rx, ry, color, outline = true) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) ctx.stroke();
}

function shape(d, fill) {
  const path = new Path2D(d);
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.stroke(path);
}

const sky = ctx.createRadialGradient(560, 125, 0, 500, 170, 600);
sky.addColorStop(0, '#531317');
sky.addColorStop(0.6, '#261113');
sky.addColorStop(1, '#101010');

// Paisaje determinista para que arrastrar la barra también rebobine la escena.
function draw(t) {
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 800, 400);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = ink;
  const phase = t / duration * Math.PI * 2;
  for (let i = 0; i < 78; i++) {
    const x = ((i * 137 - t * (1 + i % 4) * 800 / duration) % 800 + 800) % 800;
    const y = i * i * 29 % 401;
    const r = 2 + Math.sin(i + phase * 5);
    if (i % 6 === 0) {
      ctx.fillStyle = '#ffcf32';
      ctx.fillRect(x - r * 3, y - 2, r * 6, 4);
      ctx.fillRect(x - 2, y - r * 3, 4, r * 6);
    } else oval(x, y, r, r, '#fff9eb', false);
  }
  ctx.save();
  ctx.translate(950 - ((t / duration * 1100 + 120) % 1100), 108);
  ctx.rotate(-.3);
  oval(0, 0, 72, 72, '#ff7468');
  oval(-24, -36, 18, 12, '#d44339', false);
  shape('M-68-18C-229 1 29 86 68-18L71-7C98 25 -95 38 -71-8Z', '#ffcf32');
  ctx.restore();
  ctx.save();
  ctx.translate(405 + Math.sin(phase * 2) * 130, 219 + Math.cos(phase * 4) * 70);
  ctx.rotate(-Math.sin(phase * 4) * .35);
  shape('M-70-27Q-145-34 ' + (-178 + Math.sin(phase * 52) * 14) + ' 0 Q-142 31-70 27Z', '#ff963d');
  oval(-95, 0, 39, 14, '#ffdf56', false);
  shape('M-73-20Q-103-86-8-69L20-20ZM-73 20Q-103 86-8 69L20 20Z', red);
  shape('M-85-29Q21-94 133 0Q21 94-85 29Z', '#fff9eb');
  shape('M71-41Q105-28 133 0Q105 28 71 41Q88 0 71-41Z', '#ff313b');
  oval(16, 0, 35, 35, red);
  oval(16, 0, 25, 25, '#353535');
  oval(8, -8, 7, 7, 'white', false);
  shape('M-28 0Q-68-28-115 0Q-68 28-28 0Z', '#ff313b');
  ctx.restore();
  copy.drawImage(first.canvas, 0, 0);
}

function render() {
  draw(seconds);
  for (const player of players) {
    const clock = '0:' + String(Math.floor(seconds)).padStart(2, '0');
    if (player.time.textContent !== clock) player.time.textContent = clock;
    player.position.value = seconds;
  }
}

function tick(now) {
  if (previous != null) seconds = (seconds + speed * (now - previous) / 1000) % duration;
  previous = now;
  render();
  frame = requestAnimationFrame(tick);
}

function updateLoop() {
  cancelAnimationFrame(frame);
  previous = null;
  if (playing && inView && !document.hidden) frame = requestAnimationFrame(tick);
}

function updateControls() {
  const rate = speed.toLocaleString(document.documentElement.lang) + '×';
  for (const player of players) {
    icon(player.play, playing ? 'pause' : 'play', playing ? labels.pause : labels.play);
    player.speed.textContent = rate;
    player.speed.setAttribute('aria-label', labels.speed + rate);
  }
  showActivity();
}

function setPlaying(on) {
  playing = on;
  updateControls();
  updateLoop();
}

for (const player of players) {
  player.play.onclick = () => setPlaying(!playing);
  player.position.oninput = () => {
    seconds = player.position.valueAsNumber;
    render();
  };
  player.position.onchange = () => showActivity(labels.synced + ' · ' + first.time.textContent);
  player.speed.onclick = () => {
    speed = speed === 2 ? .5 : speed + .5;
    updateControls();
  };
}
render();
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView && !started) {
    started = true;
    setPlaying(!reduced.matches && !document.body.classList.contains('paused'));
  } else updateLoop();
}).observe($('.screens'));
document.addEventListener('visibilitychange', updateLoop);
reduced.addEventListener('change', () => {
  if (reduced.matches) setPlaying(false);
});

function react(button) {
  const effect = button.dataset.effect;
  showActivity(button.ariaLabel + labels.both);
  const confetti = effect === 'confetti';
  for (const {el} of players) {
    const scene = el.querySelector('.scene');
    scene.querySelectorAll('span').forEach(item => item.remove());
    if (reduced.matches || document.body.classList.contains('paused')) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = button.ariaLabel;
      scene.append(badge);
      setTimeout(() => badge.remove(), 1800);
    } else if (effect === 'buzz') {
      el.animate([0,-7,7,-5,5,-3,0].map(x => ({transform: 'translateX(' + x + 'px)'})), {duration: 320, iterations: 2});
    } else {
      for (let i = 0; i < (confetti ? 42 : 10); i++) {
        const item = document.createElement('span');
        item.className = confetti ? 'confetti' : 'heart-pop';
        if (!confetti) item.textContent = button.textContent;
        item.style.left = (i * 31 % 94 + 2) + '%';
        scene.append(item);
        item.animate([
          { top: confetti ? '-10%' : '105%', transform: 'rotate(0deg)' },
          { top: confetti ? '110%' : '-25%', transform: confetti ? 'rotate(540deg)' : 'rotate(-30deg)' }
        ], {duration: 1100 + i % 5 * 140, delay: i * 37 % 530, fill: 'both'}).onfinish = () => item.remove();
      }
    }
  }
}
document.querySelectorAll('[data-effect]').forEach(button => button.onclick = () => react(button));
