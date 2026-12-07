/*
 * Safari schlägt bei Textfeldern Mac-Kontakte vor (Name, Telefon, E-Mail, Adresse …) – auch ungefragt,
 * sobald ein Feld den Fokus bekommt. Das nervt beim Arbeiten (Betreiber, 07.12.2026).
 * Safari bietet Kontakte bei Suchfeldern (type="search") nicht an. Deshalb werden alle Text-, E-Mail- und
 * Telefonfelder der App beim Erscheinen zu Suchfeldern gemacht (Aussehen über CSS wie bisher):
 *   - Tastatur auf dem iPhone bleibt passend (inputmode email/tel), Eingabetaste „Fertig“ statt „Suchen“
 *   - Escape leert ein Suchfeld normalerweise – hier wird der Inhalt sofort zurückgesetzt
 * Nicht im Browser Safari getestet (nur Chromium); Ersatz: Safari → Einstellungen → Automatisch ausfüllen →
 * „Informationen aus meinen Kontakten verwenden“ ausschalten.
 */
(function () {
  'use strict';
  const TYPES = { text: '', email: 'email', tel: 'tel', '': '' };

  function fix(inp) {
    if (!(inp instanceof HTMLInputElement) || inp.dataset.noAf) return;
    const t = (inp.getAttribute('type') || '').toLowerCase();
    if (!(t in TYPES)) return;
    inp.dataset.noAf = '1';
    if (TYPES[t] && !inp.getAttribute('inputmode')) inp.setAttribute('inputmode', TYPES[t]);
    if (!inp.getAttribute('enterkeyhint')) inp.setAttribute('enterkeyhint', 'done');
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('autocorrect', inp.getAttribute('autocorrect') || 'off');
    inp.setAttribute('data-1p-ignore', '');
    inp.setAttribute('data-lpignore', 'true');
    try { inp.type = 'search'; } catch (e) { /* egal */ }
  }
  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'INPUT') fix(root);
    root.querySelectorAll('input').forEach(fix);
  }

  // Escape soll in Formularen nichts löschen (bei Suchfeldern wäre das sonst die Standardwirkung)
  document.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key !== 'Escape' || !(el instanceof HTMLInputElement) || !el.dataset.noAf) return;
    const v = el.value;
    setTimeout(() => { if (el.value !== v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } }, 0);
  }, true);

  const start = () => {
    scan(document.body);
    new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach(scan))).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
