// Suggestions and corrections: the same file in every project (_chasis/CONVENTIONS.md, section 2e).
// Copy it as it is and load it from app.js. Any element with `data-suggest` opens the form:
//   <button data-suggest>Suggestions</button>                          a suggestion about the project
//   <button data-suggest="id 12 · The name of the record">…</button>   a correction to that record
// The message goes to the one mailbox of all the projects (_chasis/sugerencias/recibir.gs), with the
// project's name, read from this file's own folder. No address is written in any page.
const ENDPOINT = '';

const WORDS = {
  en: { title: 'Suggestions and corrections', about: 'About', kind: 'What is it?', sugerencia: 'A suggestion', dato: 'A wrong or missing fact', fallo: 'The page does not work well',
    mensaje: 'Tell me', evidencia: 'How do you know? A link, if there is one (optional)', nombre: 'Your name (optional)', email: 'Your email, if you want an answer (optional)',
    sent: 'This goes to the author with the address and version of this page. It is not published.', send: 'Send', sending: 'Sending…', thanks: 'Sent. Thank you.', failed: 'It could not be sent. Try again later.', off: 'The form is not connected yet.', close: 'Close' },
  es: { title: 'Sugerencias y correcciones', about: 'Sobre', kind: '¿Qué es?', sugerencia: 'Una sugerencia', dato: 'Un dato mal o que falta', fallo: 'La página no funciona bien',
    mensaje: 'Cuéntame', evidencia: '¿Cómo lo sabes? Un enlace, si lo hay (opcional)', nombre: 'Tu nombre (opcional)', email: 'Tu correo, si quieres respuesta (opcional)',
    sent: 'Le llega al autor, con la dirección y la versión de esta página. No se publica.', send: 'Enviar', sending: 'Enviando…', thanks: 'Enviado. Gracias.', failed: 'No se ha podido enviar. Inténtalo más tarde.', off: 'El formulario todavía no está conectado.', close: 'Cerrar' },
};
const here = new URL(import.meta.url);
const PROJECT = decodeURIComponent(here.pathname.split('/').at(-2));
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

const style = document.createElement('style');
// Not connected: on the published page the doors stay hidden, so nobody writes into a void.
style.textContent = `${ENDPOINT || local ? '' : '[data-suggest] { display: none !important; }'}
#tips { width: min(520px, calc(100vw - 24px)); box-sizing: border-box; max-height: 88dvh; border: 1px solid var(--edge, #dcd4c7); border-radius: 8px; padding: 16px 20px; background: var(--paper, #fff); color: var(--ink, #241a12); font-size: 14px; line-height: 1.45; }
#tips::backdrop { background: rgba(40, 32, 24, .45); }
#tips h2 { margin: 0 30px 8px 0; font-size: 18px; }
#tips p { margin: 0 0 9px; font-size: 12.5px; color: var(--muted, #6d6256); }
#tips label { display: block; margin: 0 0 9px; font-size: 13px; }
#tips :is(input, select, textarea) { display: block; width: 100%; max-width: none; height: auto; box-sizing: border-box; margin-top: 3px; padding: 7px 9px; border: 1px solid var(--edge, #dcd4c7); border-radius: 5px; background: var(--paper, #fff); color: var(--ink, #241a12); font: inherit; font-size: 16px; }
#tips textarea { resize: vertical; }
#tips .trap { position: absolute; left: -9999px; width: 1px; }
#tips .close { position: absolute; top: 8px; right: 10px; border: 0; background: none; font-size: 24px; line-height: 1; color: inherit; cursor: pointer; }
#tips .send { border: 0; border-radius: 5px; padding: 8px 18px; background: var(--ink, #241a12); color: var(--paper, #fff); font-size: 14px; cursor: pointer; }
#tips .send:disabled { opacity: .5; }`;
document.head.append(style);

const box = document.createElement('dialog');
box.id = 'tips';
document.body.append(box);

export function openTip(record = '') {
  const w = WORDS[document.documentElement.lang.slice(0, 2)] || WORDS.en;
  box.innerHTML = `<button type="button" class="close" aria-label="${w.close}">×</button><h2>${w.title}</h2><p class="record"></p>
    <form><label>${w.kind}<select name="tipo">${['sugerencia', 'dato', 'fallo'].map(k => `<option value="${k}">${w[k]}</option>`).join('')}</select></label>
    <label>${w.mensaje}<textarea name="mensaje" rows="4" maxlength="4000" required></textarea></label>
    <label>${w.evidencia}<input name="evidencia" maxlength="500" autocomplete="off"></label>
    <label>${w.nombre}<input name="nombre" maxlength="120" autocomplete="off"></label>
    <label>${w.email}<input name="email" type="email" maxlength="200" autocomplete="off"></label>
    <input class="trap" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
    <p>${w.sent}</p><button class="send">${w.send}</button> <span role="status"></span></form>`;
  const form = box.querySelector('form'), said = box.querySelector('[role=status]'), about = box.querySelector('.record');
  about.hidden = !record;
  about.textContent = `${w.about}: ${record}`;
  form.tipo.value = record ? 'dato' : 'sugerencia';
  form.onsubmit = async e => {
    e.preventDefault();
    if (!ENDPOINT) { said.textContent = w.off; return; }
    const data = new URLSearchParams(new FormData(form));
    data.set('proyecto', PROJECT); data.set('ficha', record); data.set('url', location.href); data.set('version', here.searchParams.get('v') || '');
    const send = box.querySelector('.send');
    send.disabled = true; said.textContent = w.sending;
    // `no-cors` hides the answer: a send that does not throw is taken as sent.
    try { await fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', body: data }); said.textContent = w.thanks; form.reset(); }
    catch { said.textContent = w.failed; }
    finally { send.disabled = false; }
  };
  box.showModal();
}
box.addEventListener('click', e => { if (e.target === box || e.target.closest('.close')) box.close(); });
document.addEventListener('click', e => { const door = e.target.closest('[data-suggest]'); if (door) openTip(door.dataset.suggest); });
