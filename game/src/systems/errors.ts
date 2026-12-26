import { t } from '../data/strings';
import { getAnalytics } from './analytics';
import { getSession } from './session';

let shown = false;

/** Un panda con una tirita y la flecha de volver a empezar. Van aquí dentro: tienen que salir aunque no cargue nada. */
const PANDA =
  '<svg viewBox="0 0 100 92" width="100%" height="100%" aria-hidden="true"><g fill="#2b2b33"><circle cx="20" cy="20" r="15"/><circle cx="80" cy="20" r="15"/></g>' +
  '<ellipse cx="50" cy="50" rx="42" ry="38" fill="#fffaf0"/><g fill="#2b2b33"><ellipse cx="32" cy="50" rx="11" ry="13" transform="rotate(20 32 50)"/>' +
  '<ellipse cx="68" cy="50" rx="11" ry="13" transform="rotate(-20 68 50)"/><ellipse cx="50" cy="62" rx="6" ry="4"/></g>' +
  '<g fill="#fff"><circle cx="34" cy="48" r="4.5"/><circle cx="66" cy="48" r="4.5"/></g><g fill="#ff9e9e"><ellipse cx="20" cy="66" rx="6" ry="4"/><ellipse cx="80" cy="66" rx="6" ry="4"/></g>' +
  '<path d="M42 76q8-7 16 0" fill="none" stroke="#2b2b33" stroke-width="3" stroke-linecap="round"/>' +
  '<g transform="rotate(-24 60 24)"><rect x="42" y="17" width="36" height="14" rx="7" fill="#f2b48a"/><rect x="53" y="17" width="14" height="14" fill="#fbe3cf"/></g></svg>';
const RETRY =
  '<svg viewBox="0 0 24 24" width="1em" height="1em" style="display:block;margin:auto" aria-hidden="true"><path d="M18.5 8A7.5 7.5 0 1 0 19.5 13" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><path d="M21.5 3v8h-8z" fill="#fff"/></svg>';

/**
 * Pantalla "¡Ups!" con un panda y un botón grande que recarga. Es HTML encima del canvas, no una escena
 * de Phaser: si el error rompió el bucle del juego, una escena ya no se dibujaría.
 */
function showErrorScreen(): void {
  if (shown) return;
  shown = true;
  const screen = document.createElement('div');
  screen.id = 'error-screen';
  screen.setAttribute('role', 'alert');
  screen.style.cssText =
    'position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4vh;' +
    'background:#1d2b1f;color:#ffd54a;font-family:sans-serif;text-align:center;';
  const title = document.createElement('div');
  title.textContent = t('error.title');
  title.style.cssText = 'font-size:min(14vh,12vw);font-weight:bold;';
  const art = document.createElement('div');
  art.innerHTML = PANDA;
  art.style.cssText = 'width:min(34vh,40vw);height:min(31vh,37vw);';
  const retry = document.createElement('button');
  retry.id = 'error-retry';
  retry.innerHTML = RETRY;
  retry.setAttribute('aria-label', t('error.retry'));
  retry.style.cssText =
    'font-size:min(12vh,10vw);min-width:96px;min-height:96px;padding:2vh 6vh;border:0;border-radius:24px;background:#43a047;cursor:pointer;';
  retry.addEventListener('click', () => window.location.reload());
  screen.append(title, art, retry);
  document.body.append(screen);
}

async function handle(error: unknown): Promise<void> {
  console.error('[ZooEsponji] Error no controlado:', error);
  // A las estadísticas anónimas solo va un mensaje corto, sin traza.
  getAnalytics()?.reportError(error);
  try {
    await getSession().saveIfValid();
  } catch {
    // Sin sesión o sin almacenamiento: no hay nada que guardar.
  }
  showErrorScreen();
}

export function installErrorHandlers(): void {
  window.addEventListener('error', (event) => void handle(event.error ?? event.message));
  window.addEventListener('unhandledrejection', (event) => void handle(event.reason));
}
