// Reisekonto: Reisen mit Übernachtung erfassen, Stand ansehen, Stunden auf das Überstundenkonto umbuchen.
// Rechenregeln stehen in js/core/calc.js (tripMinutes, travelAccount).

import { h, toast, openSheet, confirmSheet, field } from './dom.js';
import * as store from '../data/store.js';
import { travelAccount, tripMinutes, transferList, isLocked } from '../core/calc.js';
import { fmtHM, fmtDateShort, parseHM, nowPoint, todayISO, nowHM, addDays } from '../core/dates.js';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function fmtDT(v) {
  if (!v) return 'noch unterwegs';
  const d = new Date(v.slice(0, 10) + 'T12:00:00');
  return WD[d.getDay()] + ' ' + fmtDateShort(v.slice(0, 10)) + ' ' + v.slice(11);
}

function tripTitle(t) {
  const from = fmtDateShort(t.start.slice(0, 10));
  const to = t.end ? fmtDateShort(t.end.slice(0, 10)) : '…';
  return (from === to ? from : from + ' bis ' + to) + (t.dest ? ' · ' + t.dest : '');
}

/** Kurzer Stand für die Kachel auf "Heute". */
export function travelSummary(state, now) {
  const acc = travelAccount(state, now);
  return { balanceMin: acc.balanceMin, balanceAllMin: acc.balanceAllMin, count: acc.trips.length, running: acc.trips.some((t) => t.open && t.valid) };
}

/** Hauptfenster: Stand, Reisen, Umbuchungen. */
export function openTravel(ctx) {
  openSheet(
    (api) => {
      const state = store.get();
      const acc = travelAccount(state, nowPoint());
      const transfers = transferList(state);
      const refresh = () => api.rerender();
      return h(
        'div',
        { class: 'stack' },
        h(
          'section',
          { class: 'tiles two' },
          h('div', { class: 'tile ' + (acc.balanceMin > 0 ? 'pos' : '') }, h('div', { class: 'tile-label' }, 'Reisekonto'), h('div', { class: 'tile-value mono' }, fmtHM(acc.balanceMin)), h('div', { class: 'tile-sub' }, 'ohne Nachtruhe · umbuchbar')),
          h('div', { class: 'tile' }, h('div', { class: 'tile-label' }, 'Mit Nacht'), h('div', { class: 'tile-value mono' }, fmtHM(acc.balanceAllMin)), h('div', { class: 'tile-sub' }, 'alles weg von zuhause'))
        ),
        h(
          'dl',
          { class: 'facts' },
          h('dt', null, 'Frei unterwegs, ohne Nachtruhe'), h('dd', { class: 'mono' }, fmtHM(acc.freeNoNightMin)),
          h('dt', null, 'Frei unterwegs, mit Nacht'), h('dd', { class: 'mono' }, fmtHM(acc.freeMin)),
          h('dt', null, 'Schon umgebucht'), h('dd', { class: 'mono' }, acc.transferredMin ? '−' + fmtHM(acc.transferredMin) : '0:00')
        ),
        h(
          'div',
          { class: 'row wrap' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => openTripEditor(ctx, null, null, refresh) }, '+ Reise mit Übernachtung'),
          h('button', { class: 'btn', type: 'button', disabled: acc.balanceMin <= 0, onclick: () => openTransfer(ctx, acc.balanceMin, refresh) }, 'Umbuchen')
        ),
        h('p', { class: 'hint' }, 'Inoffiziell, nur für dich. Umgebuchte Stunden kommen auf dein Überstundenkonto und stehen im Excel-Bericht in der Spalte "davon aus Reisekonto".'),
        h('h3', null, 'Reisen'),
        acc.trips.length
          ? h(
              'ul',
              { class: 'list' },
              acc.trips.map((t) =>
                h(
                  'li',
                  { class: 'clickable trip-item', onclick: () => openTripEditor(ctx, t.trip, null, refresh) },
                  h('div', { class: 'grow' }, h('strong', null, tripTitle(t.trip)), h('div', { class: 'muted small' }, t.valid ? 'weg ' + fmtHM(t.awayMin) + ' · gearbeitet ' + fmtHM(t.workMin) + (t.open ? ' · läuft' : '') : 'Zeiten unvollständig')),
                  h('div', { class: 'mono right' }, h('div', null, '+' + fmtHM(t.freeNoNightMin)), h('div', { class: 'muted small' }, 'mit Nacht ' + fmtHM(t.freeMin)))
                )
              )
            )
          : h('p', { class: 'empty' }, 'Noch keine Reise erfasst.'),
        h('h3', null, 'Umbuchungen'),
        transfers.length
          ? h(
              'ul',
              { class: 'list' },
              transfers.map((t) =>
                h(
                  'li',
                  null,
                  h('div', { class: 'grow' }, h('strong', null, fmtDateShort(t.date)), t.note ? h('div', { class: 'muted small' }, t.note) : null),
                  h('span', { class: 'mono' }, fmtHM(t.min)),
                  h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Umbuchung löschen', onclick: async () => {
                    if (!(await confirmSheet({ title: 'Umbuchung löschen?', text: fmtHM(t.min) + ' gehen zurück ins Reisekonto und vom Überstundenkonto runter.', ok: 'Löschen', danger: true }))) return;
                    try {
                      store.deleteTransfer(t.id);
                      toast('Umbuchung gelöscht');
                    } catch (e) {
                      toast(e.message, 'bad');
                    }
                    refresh();
                  } }, '×')
                )
              )
            )
          : h('p', { class: 'empty' }, 'Noch nichts umgebucht.')
      );
    },
    { title: 'Reisekonto', wide: true }
  );
}

/** Reise anlegen oder bearbeiten. date: Vorschlag für den Abreisetag. */
export function openTripEditor(ctx, trip, date = null, onDone = null) {
  const today = todayISO();
  const d0 = date || today;
  const draft = trip
    ? { ...trip }
    : { start: d0 + 'T' + (d0 === today ? nowHM() : '07:00'), end: '', dest: '', note: '' };
  const sDate = h('input', { type: 'date', value: draft.start.slice(0, 10) });
  const sTime = h('input', { type: 'time', class: 'mono', value: draft.start.slice(11) });
  const eDate = h('input', { type: 'date', value: draft.end ? draft.end.slice(0, 10) : addDays(draft.start.slice(0, 10), 1) });
  const eTime = h('input', { type: 'time', class: 'mono', value: draft.end ? draft.end.slice(11) : '' });
  const dest = h('input', { type: 'text', value: draft.dest, placeholder: 'z.B. Köln, Messe ISE' });
  const note = h('input', { type: 'text', value: draft.note, placeholder: 'optional' });
  const preview = h('div', { class: 'preview' });

  const read = () => {
    const start = sDate.value && sTime.value ? sDate.value + 'T' + sTime.value : '';
    const end = eDate.value && eTime.value ? eDate.value + 'T' + eTime.value : '';
    return { ...draft, start, end, dest: dest.value.trim(), note: note.value.trim() };
  };
  const update = () => {
    const t = read();
    const m = tripMinutes(store.get(), t, nowPoint());
    if (!t.start) return preview.replaceChildren(h('p', { class: 'muted small' }, 'Abfahrt eintragen.'));
    if (t.end && t.end <= t.start) return preview.replaceChildren(h('p', { class: 'bad small' }, 'Die Ankunft liegt vor der Abfahrt.'));
    if (!m.valid) return preview.replaceChildren(h('p', { class: 'muted small' }, 'Noch keine Zeit unterwegs.'));
    preview.replaceChildren(
      h(
        'dl',
        { class: 'facts' },
        h('dt', null, 'Weg von zuhause'), h('dd', { class: 'mono' }, fmtHM(m.awayMin) + (m.open ? ' (bis jetzt)' : '')),
        h('dt', null, 'Davon gearbeitet (gestempelt)'), h('dd', { class: 'mono' }, fmtHM(m.workMin)),
        h('dt', null, 'Frei, mit Nacht'), h('dd', { class: 'mono' }, fmtHM(m.freeMin)),
        h('dt', null, h('strong', null, 'Frei, ohne Nachtruhe')), h('dd', { class: 'mono' }, h('strong', null, fmtHM(m.freeNoNightMin)))
      ),
      h('p', { class: 'hint' }, 'Gearbeitet zählt, was du in diesem Zeitraum gestempelt hast. Stempel die Reise also wie gewohnt.')
    );
  };
  for (const el of [sDate, sTime, eDate, eTime]) el.addEventListener('change', update);

  openSheet(
    (api) => {
      setTimeout(update, 0);
      return h(
        'div',
        { class: 'stack' },
        h('p', { class: 'muted small' }, 'Von der Abfahrt zuhause bis zur Ankunft zuhause.'),
        h('div', { class: 'grid2' }, field('Abfahrt Datum', sDate), field('Uhrzeit', sTime)),
        h('div', { class: 'grid2' }, field('Ankunft Datum', eDate), field('Uhrzeit', eTime, 'Leer lassen, solange du unterwegs bist.')),
        field('Ziel', dest),
        field('Notiz', note),
        preview,
        h(
          'div',
          { class: 'row end wrap' },
          trip
            ? h('button', { class: 'btn danger', type: 'button', onclick: async () => {
                if (!(await confirmSheet({ title: 'Reise löschen?', text: tripTitle(trip), ok: 'Löschen', danger: true }))) return;
                store.deleteTrip(trip.id);
                toast('Reise gelöscht');
                api.close();
                onDone?.();
              } }, 'Löschen')
            : null,
          h('button', { class: 'btn primary', type: 'button', onclick: () => {
            const t = read();
            if (!t.start) return toast('Bitte Abfahrt eintragen', 'bad');
            if (t.end && t.end <= t.start) return toast('Die Ankunft liegt vor der Abfahrt', 'bad');
            store.saveTrip(t);
            toast('Reise gespeichert');
            api.close();
            onDone?.();
          } }, 'Speichern')
        )
      );
    },
    { title: trip ? 'Reise bearbeiten' : 'Reise mit Übernachtung' }
  );
}

/** Stunden vom Reisekonto auf das Überstundenkonto umbuchen. */
function openTransfer(ctx, maxMin, onDone) {
  const today = todayISO();
  const amount = h('input', { type: 'text', inputmode: 'decimal', class: 'mono', placeholder: fmtHM(maxMin), value: '' });
  const date = h('input', { type: 'date', value: today });
  const note = h('input', { type: 'text', placeholder: 'z.B. Ausgleich Messe Köln' });
  openSheet(
    (api) =>
      h(
        'div',
        { class: 'stack' },
        h('p', null, 'Verfügbar: ', h('strong', { class: 'mono' }, fmtHM(maxMin)), ' (ohne Nachtruhe).'),
        field('Stunden', amount, 'Format 4:30 oder 4,5.'),
        h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: () => (amount.value = fmtHM(maxMin)) }, 'Alles')),
        field('Datum', date, 'Ab diesem Tag zählt es auf dem Überstundenkonto.'),
        field('Notiz', note),
        h(
          'div',
          { class: 'row end' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => {
            const min = parseHM(amount.value || fmtHM(maxMin));
            if (min == null || min <= 0) return toast('Bitte Stunden eintragen', 'bad');
            if (min > maxMin) return toast('Mehr als verfügbar. Höchstens ' + fmtHM(maxMin), 'bad');
            if (!date.value) return toast('Bitte Datum wählen', 'bad');
            if (isLocked(store.get().settings, date.value)) return toast('Dieser Monat ist abgeschlossen', 'bad');
            store.addTransfer({ date: date.value, min, note: note.value.trim() });
            toast(fmtHM(min) + ' umgebucht');
            api.close();
            onDone?.();
          } }, 'Umbuchen')
        )
      ),
    { title: 'Aufs Überstundenkonto umbuchen' }
  );
}
