import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inRideOrder, ordersAfter } from '../src/lib/admin/order.ts';
import { isScene, SCENES, sceneOf, sectionOf } from '../src/lib/admin/scenes.ts';

const stop = (id: number, ...photos: number[]) => ({ id, photos: photos.map((photo) => ({ id: photo })) });
const stops = [stop(1, 11, 12, 13, 14), stop(2, 21, 22)];

test('sorting part of a stop leaves its other photos where they are', () => {
  assert.deepEqual(ordersAfter(stops, [14, 12]), [{ stopId: 1, ids: [11, 14, 13, 12] }]);
});

test('sorting photos of two stops saves each stop that changes', () => {
  assert.deepEqual(ordersAfter(stops, [13, 11, 21, 22]), [{ stopId: 1, ids: [13, 12, 11, 14] }]);
  assert.deepEqual(ordersAfter(stops, [13, 11, 22, 21]).map(({ stopId }) => stopId), [1, 2]);
  assert.deepEqual(ordersAfter(stops, [11, 12, 21]), []);
});

test('photos of an earlier stop stay in front', () => {
  assert.deepEqual(inRideOrder(stops, [22, 13, 21, 11]), [13, 11, 22, 21]);
});

test('every section is a scene, and so is the last wheel', () => {
  for (const scene of SCENES) assert.equal(sceneOf({ section: sectionOf(scene) }), scene);
  assert.equal(sceneOf({ section: null }), 'roda');
  assert.ok(isScene('nganjuk') && !isScene('jakarta') && !isScene('__proto__'));
});
