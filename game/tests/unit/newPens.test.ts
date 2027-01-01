import { describe, expect, it } from 'vitest';
import { NewPens, boughtPens } from '../../src/core/newPens';
import { initialState } from '../../src/core/economy';

describe('recintos con algo recién comprado', () => {
  it('se apuntan una vez cada uno, aunque lleguen dos animales', () => {
    const news = new NewPens();
    news.add(['panda']);
    news.add(['ovejas', 'panda']);
    expect(news.list()).toEqual(['panda', 'ovejas']);
  });
  it('al llegar a uno se quita ese, y los demás siguen', () => {
    const news = new NewPens();
    news.add(['panda', 'ovejas']);
    news.seen('panda');
    news.seen('leon');
    expect(news.list()).toEqual(['ovejas']);
  });
  it('una compra apunta el recinto donde hay un animal más; Luna y la clínica, ninguno', () => {
    const before = initialState();
    expect(boughtPens(before, { ...before, counts: { ...before.counts, panda: 1 } })).toEqual(['panda']);
    expect(boughtPens(before, { ...before, counts: { ...before.counts, cabra: before.counts.cabra + 1 } })).toEqual(['cabra']);
    expect(boughtPens(before, { ...before, luna: true, clinic: true })).toEqual([]);
  });
});
