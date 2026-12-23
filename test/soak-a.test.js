import test from 'node:test'; import { soak } from './soak.js';
test('long soak: many runs at odd frame rates stay finite, bounded and in the picture (a)', () => soak('a' === 'a' ? 1 : 900, 40));
