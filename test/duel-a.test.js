import test from 'node:test'; import { fairDuels } from './helpers.js';
test('120 duels finish and neither seat is favoured (a)', () => fairDuels('a'.charCodeAt(0) * 1000, 120));
