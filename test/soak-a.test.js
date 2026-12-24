import test from 'node:test'; import { soak } from './soak.js';
test('long soak: many runs at odd frame rates stay finite, bounded and in the picture (a)', () => soak(1, 28));
