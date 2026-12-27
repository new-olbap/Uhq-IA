import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {prochainCreneau} from '../agent.mjs';

const REGLAGES = JSON.parse(fs.readFileSync(new URL('../reglages.json', import.meta.url), 'utf8'));
const creneau = (maintenant, occupes = [], autres = {}) =>
	prochainCreneau({...REGLAGES, ...autres}, new Date(maintenant), occupes.map((d) => new Date(d))).toISOString();

test('le matin, la vidéo part le jour même à 18 h 30, heure de Paris', () => {
	assert.equal(creneau('2026-12-28T08:00Z'), '2026-12-28T17:30:00.000Z');
});

test('à 18 h pile elle part encore le jour même, après 18 h elle passe au lendemain', () => {
	assert.equal(creneau('2026-12-28T17:00Z'), '2026-12-28T17:30:00.000Z');
	assert.equal(creneau('2026-12-28T17:01Z'), '2026-12-29T17:30:00.000Z');
});

test('un jour déjà pris est sauté, même si la publication y est à une autre heure', () => {
	assert.equal(creneau('2026-12-28T08:00Z', ['2026-12-28T17:30Z', '2026-12-29T09:00Z']), '2026-12-30T17:30:00.000Z');
});

test('changement d’heure de mars : 18 h 30 à Paris avant et après', () => {
	assert.equal(creneau('2027-03-27T08:00Z'), '2027-03-27T17:30:00.000Z');
	assert.equal(creneau('2027-03-27T22:30Z'), '2027-03-28T16:30:00.000Z');
});

test('changement d’heure d’octobre : 18 h 30 à Paris avant et après', () => {
	assert.equal(creneau('2027-10-30T08:00Z'), '2027-10-30T16:30:00.000Z');
	assert.equal(creneau('2027-10-30T21:30Z'), '2027-10-31T17:30:00.000Z');
});

test('une heure proche du changement d’heure reste juste', () => {
	assert.equal(creneau('2027-03-27T12:00Z', [], {heures: ['01:30']}), '2027-03-28T00:30:00.000Z');
});

test('seulement les jours choisis dans les réglages', () => {
	assert.equal(creneau('2026-12-28T18:00Z', [], {jours: ['lundi', 'jeudi']}), '2026-12-31T17:30:00.000Z');
});

test('deux heures par jour donnent deux publications par jour, pas plus', () => {
	const heures = ['18:30', '12:00'];
	assert.equal(creneau('2026-12-28T06:00Z', [], {heures}), '2026-12-28T11:00:00.000Z');
	assert.equal(creneau('2026-12-28T06:00Z', ['2026-12-28T11:00Z'], {heures}), '2026-12-28T17:30:00.000Z');
	assert.equal(creneau('2026-12-28T06:00Z', ['2026-12-28T11:00Z', '2026-12-28T17:30Z'], {heures}), '2026-12-29T11:00:00.000Z');
});
