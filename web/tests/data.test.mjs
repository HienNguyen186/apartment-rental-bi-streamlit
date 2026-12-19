import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = name => JSON.parse(readFileSync(new URL('../public/data/' + name + '.json', import.meta.url), 'utf8'));
const cleaned = read('listings');
const raw = read('raw');

function field(snapshot, name) {
  const index = snapshot.columns.indexOf(name);
  assert.ok(index >= 0, name);
  return snapshot.rows.map(r => r[index]);
}

function median(values) {
  const x = [...values].sort((a, b) => a - b);
  return (x[Math.floor((x.length - 1) / 2)] + x[Math.ceil((x.length - 1) / 2)]) / 2;
}

test('raw and cleaned KPI benchmarks match source audit', () => {
  assert.equal(raw.rows.length, 10000);
  assert.equal(raw.columns.length, 22);
  assert.equal(cleaned.rows.length, 9762);
  assert.equal(new Set(field(cleaned, 'city_key')).size, 1753);
  assert.equal(new Set(field(cleaned, 'state')).size, 51);
  assert.equal(median(field(raw, 'price')), 1270);
  assert.equal(median(field(cleaned, 'price')), 1264.5);
  assert.equal(median(field(cleaned, 'square_feet')), 800);
  const prices = field(cleaned, 'price');
  assert.ok(Math.abs(prices.reduce((a,b) => a+b, 0) / prices.length - 1450.3223724646589) < 1e-8);
  assert.equal(field(raw, 'pets_allowed').filter(x => x === null).length, 4163);
});

test('T is computed from listed component ranks and preserves audited geography', () => {
  const states = field(cleaned, 'state'), scores = field(cleaned, 'value_score');
  const a = field(cleaned, 'rank_sqft'), b = field(cleaned, 'rank_amenity'), c = field(cleaned, 'rank_price_per_sqft');
  const grouped = new Map();
  for (let i=0; i<scores.length; i++) {
    assert.ok(Math.abs((a[i] + b[i]) / 2 - c[i] - scores[i]) < 2e-12);
    const g = grouped.get(states[i]) ?? [];
    g.push(scores[i]);
    grouped.set(states[i], g);
  }
  const ranking = [...grouped].filter(([, s]) => s.length >= 30)
    .map(([code, s]) => [code, median(s)]).sort((a,b) => b[1] - a[1]);
  assert.equal(ranking.length, 40);
  assert.deepEqual(ranking.slice(0,3).map(x=>x[0]), ['SD','AR','NC']);
  assert.deepEqual(ranking.slice(-2).map(x=>x[0]), ['CA','DC']);
});

test('stored statistical and prediction metrics retain source magnitude and scope', () => {
  const exp = read('experiments');
  assert.equal(exp.effects.length, 26);
  const elevator = exp.effects.find(x => x.name === 'Elevator');
  assert.ok(Math.abs(elevator.m2 - 12.924246) < 1e-6);
  assert.ok(elevator.lo < elevator.m2 && elevator.hi > elevator.m2 && elevator.p2 < .05);
  const poly = exp.models.find(x => x.name === 'Polynomial degree 3');
  assert.equal(poly.mse, 189075);
  assert.equal(poly.r2, .7263);
  assert.equal(poly.folds.length, 5);
});


function diagnosticsMetrics(rows, predictions, filter = () => true) {
  const selected = rows.map((row, i) => ({ row, predicted: predictions[i] })).filter(({ row }) => filter(row));
  const average = selected.reduce((sum, { row }) => sum + row[1], 0) / selected.length;
  const residual = selected.reduce((sum, { row, predicted }) => sum + (row[1] - predicted) ** 2, 0);
  const variation = selected.reduce((sum, { row }) => sum + (row[1] - average) ** 2, 0);
  return { mse: residual / selected.length, r2: 1 - residual / variation };
}

test('seed-36 diagnostic pairs reproduce stored holdout MSE and R² for all four models', () => {
  const data = read('holdout-diagnostics');
  assert.equal(data.protocol, 'report-holdout-36');
  assert.equal(data.seed, 36);
  assert.equal(data.versions.numpy, '2.3.5');
  assert.equal(data.trainCount, 7815);
  assert.equal(data.rows.length, 1954);
  assert.equal(new Set(data.rows.map(row => row[0])).size, 1954);
  const saved = {
    OLS: [185666.7729105659, .717471588116914],
    Ridge: [185788.14343446487, .7172868990590442],
    Lasso: [185381.05256765056, .7179063676601846],
    'Polynomial degree 3': [179459.61893926488, .726916990362744],
  };
  assert.deepEqual(Object.keys(data.models).sort(), Object.keys(saved).sort());
  for (const [name, [mse, r2]] of Object.entries(saved)) {
    const model = data.models[name];
    assert.equal(model.predicted.length, data.rows.length);
    const actual = diagnosticsMetrics(data.rows, model.predicted);
    assert.ok(Math.abs(actual.mse - mse) <= 1e-5, name);
    assert.ok(Math.abs(actual.r2 - r2) <= 1e-10, name);
    assert.equal(Math.round(model.mseCvRerun), model.mseCvReport);
  }
});

test('seed-42 diagnostic pairs retain actual prices and reproduce all saved outer-fold metrics', () => {
  const data = read('oof-diagnostics');
  const exp = read('experiments');
  assert.equal(data.protocol, 'repository-oof-42');
  assert.equal(data.seed, 42);
  assert.equal(data.rows.length, cleaned.rows.length);
  const price = field(cleaned, 'price');
  assert.deepEqual(data.rows.map(row => row[1]), price);
  assert.ok(data.rows.every(([id, , fold], index) => id === index + 1 && fold >= 1 && fold <= 5));
  assert.deepEqual([1, 2, 3, 4, 5].map(f => data.rows.filter(r => r[2] === f).length), [1953,1953,1952,1952,1952]);
  for (const m of exp.models) {
    const model = data.models[m.name];
    assert.equal(model.predicted.length, data.rows.length);
    for (const fold of m.folds) {
      const actual = diagnosticsMetrics(data.rows, model.predicted, row => row[2] === fold.fold);
      assert.equal(Math.round(actual.mse), fold.mse);
      assert.ok(Math.abs(actual.r2 - fold.r2) <= .000051, m.name);
    }
  }
});
