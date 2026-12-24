// Betrieb ohne Internet: meldet sw.js an und sagt Bescheid, wenn eine neue Fassung bereitliegt.
// Neu geladen wird nur, wenn jemand auf der Startseite «Neue Fassung laden» antippt.

let wartend = null;

export const neueFassungBereit = () => wartend !== null;

export function ladeNeueFassung() {
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  wartend.postMessage('uebernehmen');
}

/** Name der gespeicherten Fassung, oder null, solange die App noch Internet braucht. */
export async function gespeicherteFassung() {
  try {
    if (!(await navigator.serviceWorker?.getRegistration())?.active) return null;
    const name = (await caches.keys()).find((n) => n.startsWith('jasstafel-'));
    return name ? name.slice('jasstafel-'.length) : null;
  } catch { return null; }
}

/** beiAenderung(neu): neu ist wahr, wenn eine neue Fassung wartet, sonst ist die App jetzt offline bereit. */
export async function starteOffline(beiAenderung) {
  // Auf dem PC beim Entwickeln immer die neuesten Dateien zeigen (zum Prüfen: ?offline)
  if (!('serviceWorker' in navigator) || (location.hostname === 'localhost' && !location.search.includes('offline'))) return;
  try {
    const anmeldung = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const melde = (sw) => {
      if (anmeldung.waiting && navigator.serviceWorker.controller) {
        wartend = anmeldung.waiting;
        beiAenderung(true);
      } else if (sw?.state === 'activated') beiAenderung(false);
    };
    const beobachte = (sw) => sw?.addEventListener('statechange', () => melde(sw));
    beobachte(anmeldung.installing);
    anmeldung.addEventListener('updatefound', () => beobachte(anmeldung.installing));
    melde();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') anmeldung.update().catch(() => {});
    });
  } catch { /* ohne Offline-Betrieb läuft die App trotzdem */ }
}
