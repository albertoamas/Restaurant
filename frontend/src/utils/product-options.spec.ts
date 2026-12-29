import { describe, expect, it } from 'vitest';
import { choicesFor, inListOrder, ruleText } from './product-options';

const option = (id: string, name: string, isActive = true) => ({ id, name, extraPrice: 0, isActive });
const flavors = { id: 'g', name: 'Sabores', options: [option('c', 'Chocolate'), option('f', 'Frutilla'), option('m', 'Menta', false)] };

describe('opciones de un producto', () => {
  it('pregunta solo las listas del producto y sin lo agotado', () => {
    const [choice, ...rest] = choicesFor({ optionGroups: [{ groupId: 'g', required: true, choose: 2 }] }, [flavors, { ...flavors, id: 'otra' }]);
    expect(rest).toEqual([]);
    expect(choice).toMatchObject({ name: 'Sabores', choose: 2 });
    expect(choice.options.map((o) => o.name)).toEqual(['Chocolate', 'Frutilla']);
    expect(choicesFor({}, [flavors])).toEqual([]);
  });

  it('una lista con todo agotado no se pregunta: el producto se puede vender', () => {
    const off = { ...flavors, options: [option('m', 'Menta', false)] };
    expect(choicesFor({ optionGroups: [{ groupId: 'g', required: true, choose: 2 }] }, [off])).toEqual([]);
  });

  it('da igual el orden en que se tocaron', () => {
    const choices = choicesFor({ optionGroups: [{ groupId: 'g', required: true, choose: 2 }] }, [flavors]);
    expect(inListOrder(choices, { g: ['f', 'c'] })).toEqual(inListOrder(choices, { g: ['c', 'f'] }));
    expect(inListOrder(choices, { g: ['c', 'c'] }).map((o) => o.name)).toEqual(['Chocolate', 'Chocolate']);
  });
});

it('ruleText', () => {
  expect([{ required: true, choose: 2 }, { required: false, choose: 3 }, { required: false, choose: null }].map(ruleText))
    .toEqual(['elige 2', 'hasta 3', 'opcional']);
});
