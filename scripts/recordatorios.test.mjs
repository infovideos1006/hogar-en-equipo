import test from 'node:test';
import assert from 'node:assert/strict';
import { planificar } from './recordatorios.mjs';
import { occurs, tocaRecordar, ahoraEn, podar } from '../logica.js';

const members = [
  { id: 'm1', name: 'Carlos', role: 'adulto' },
  { id: 'm2', name: 'Mamá', role: 'adulto' },
  { id: 'm3', name: 'Sofía', role: 'nino' }
];
const devices = [{ memberId: 'm1', token: 'T1' }, { memberId: 'm2', token: 'T2' }];
const home = { resumen: true, resumenHora: 7 };

test('repeticiones', () => {
  assert.equal(occurs({ date: '2026-12-11', repeat: 'none' }, '2026-12-11'), true);
  assert.equal(occurs({ date: '2026-12-11', repeat: 'none' }, '2026-12-12'), false);
  assert.equal(occurs({ date: '2026-12-11', repeat: 'daily' }, '2026-12-20'), true);
  assert.equal(occurs({ date: '2026-12-11', repeat: 'daily' }, '2026-12-10'), false);
  assert.equal(occurs({ date: '2026-12-11', repeat: 'weekdays' }, '2026-12-12'), false); // sábado
  assert.equal(occurs({ date: '2026-12-11', repeat: 'weekdays' }, '2026-12-14'), true);  // lunes
  assert.equal(occurs({ date: '2026-12-11', repeat: 'weekly' }, '2026-12-18'), true);    // viernes siguiente
  assert.equal(occurs({ date: '2026-12-11', repeat: 'weekly' }, '2026-12-17'), false);
});

test('ventana del recordatorio', () => {
  const t = { date: '2026-12-11', repeat: 'none', time: '14:30', remind: '15' };
  assert.equal(tocaRecordar(t, '2026-12-11', 14 * 60 + 14), false); // muy temprano
  assert.equal(tocaRecordar(t, '2026-12-11', 14 * 60 + 15), true);
  assert.equal(tocaRecordar(t, '2026-12-11', 15 * 60), true);       // con retraso
  assert.equal(tocaRecordar(t, '2026-12-11', 15 * 60 + 1), false);  // demasiado tarde
  assert.equal(tocaRecordar({ ...t, avisos: { '2026-12-11': true } }, '2026-12-11', 14 * 60 + 20), false);
  assert.equal(tocaRecordar({ ...t, done: { '2026-12-11': { s: 'ok' } } }, '2026-12-11', 14 * 60 + 20), false);
  assert.equal(tocaRecordar({ ...t, remind: '' }, '2026-12-11', 14 * 60 + 20), false);
  assert.equal(tocaRecordar({ ...t, remind: '0' }, '2026-12-11', 14 * 60 + 29), false);
  assert.equal(tocaRecordar({ ...t, remind: '0' }, '2026-12-11', 14 * 60 + 30), true);
});

test('hora de Lima', () => {
  const r = ahoraEn('America/Lima', new Date('2026-12-11T06:05:00Z'));
  assert.deepEqual(r, { fecha: '2026-12-11', min: 65 });
});

test('aviso al responsable, o a los adultos si no tiene celular', () => {
  const tasks = [
    { id: 'a', title: 'Lavar platos', who: 'm1', date: '2026-12-11', repeat: 'none', time: '14:30', remind: '15' },
    { id: 'b', title: 'Dar de comer al perro', who: 'm3', date: '2026-12-01', repeat: 'daily', time: '14:30', remind: '15' }
  ];
  const { envios, cambios } = planificar({ home: { ...home, ultimoResumen: '2026-12-11' }, members, tasks, devices, fecha: '2026-12-11', min: 14 * 60 + 20 });
  assert.equal(envios.length, 2);
  assert.deepEqual(envios[0].tokens, ['T1']);
  assert.deepEqual(envios[1].tokens.sort(), ['T1', 'T2']);
  assert.match(envios[1].title, /Sofía/);
  assert.equal(cambios.filter(c => c.taskId).length, 2);
});

test('aviso de aprobación una sola vez', () => {
  const t = { id: 'c', title: 'Ordenar cuarto', who: 'm3', date: '2026-12-11', repeat: 'none', done: { '2026-12-11': { s: 'rev' } } };
  let r = planificar({ home: { ...home, ultimoResumen: '2026-12-11' }, members, tasks: [t], devices, fecha: '2026-12-11', min: 600 });
  assert.equal(r.envios.length, 1);
  t.done['2026-12-11'].avisado = true;
  r = planificar({ home: { ...home, ultimoResumen: '2026-12-11' }, members, tasks: [t], devices, fecha: '2026-12-11', min: 610 });
  assert.equal(r.envios.length, 0);
});

test('resumen de la mañana solo una vez al día', () => {
  const tasks = [{ id: 'a', title: 'Tender la cama', who: 'm1', date: '2026-12-01', repeat: 'daily' }];
  let r = planificar({ home, members, tasks, devices, fecha: '2026-12-11', min: 6 * 60 + 50 });
  assert.equal(r.envios.length, 0);
  r = planificar({ home, members, tasks, devices, fecha: '2026-12-11', min: 7 * 60 + 5 });
  assert.equal(r.envios.length, 1);
  assert.equal(r.envios[0].title, 'Hoy tienes 1 tarea');
  r = planificar({ home: { ...home, ultimoResumen: '2026-12-11' }, members, tasks, devices, fecha: '2026-12-11', min: 7 * 60 + 15 });
  assert.equal(r.envios.length, 0);
});

test('podar fechas viejas', () => {
  assert.deepEqual(Object.keys(podar({ '2026-09-01': 1, '2026-12-01': 1 }, '2026-12-11', 60)), ['2026-12-01']);
});
