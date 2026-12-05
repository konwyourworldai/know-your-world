import { describe, expect, it } from 'vitest';
import { checkAnswer } from './answer';
import { ALL_ENTITY_CANDIDATES, ALL_CAPITAL_CANDIDATES, entityCandidate, capitalCandidates } from './candidates';
import { getEntity } from '../data';
import { editDistance } from './text';

const country = (input: string, id: string) => checkAnswer(input, [entityCandidate(getEntity(id))], ALL_ENTITY_CANDIDATES);
const capital = (input: string, id: string) => checkAnswer(input, capitalCandidates(getEntity(id)), ALL_CAPITAL_CANDIDATES);

describe('edit distance', () => {
  it('counts a swap of two letters as one typo', () => expect(editDistance('liechtenstien', 'liechtenstein')).toBe(1));
});

describe('country answers', () => {
  it('accepts the exact name in any case', () => expect(country('liechtenstein', 'LI').result).toBe('exact'));
  it('forgives a small typo and shows the right spelling', () => {
    expect(country('Liechtenstien', 'LI')).toEqual({ result: 'typo', id: 'LI', display: 'Liechtenstein' });
  });
  it('accepts alternative names', () => {
    expect(country('Czech Republic', 'CZ').result).toBe('exact');
    expect(country("Côte d'Ivoire", 'CI').result).toBe('exact');
    expect(country('cote divoire', 'CI').result).toBe('exact');
    expect(country('Burma', 'MM').result).toBe('exact');
    expect(country('Swaziland', 'SZ').result).toBe('exact');
    expect(country('Holland', 'NL').result).toBe('exact');
  });
  it('does not accept a different country that is one letter away', () => {
    expect(country('Niger', 'NG')).toMatchObject({ result: 'wrong', matchedId: 'NE' });
    expect(country('Nigeria', 'NE')).toMatchObject({ result: 'wrong', matchedId: 'NG' });
    expect(country('Iran', 'IQ')).toMatchObject({ result: 'wrong', matchedId: 'IR' });
    expect(country('Austria', 'AU')).toMatchObject({ result: 'wrong', matchedId: 'AT' });
    expect(country('Dominica', 'DO')).toMatchObject({ result: 'wrong', matchedId: 'DM' });
    expect(country('Guinea', 'GW').result).toBe('wrong');
  });
  it('does not forgive typos in very short names', () => expect(country('Peri', 'PE').result).toBe('wrong'));
  it('accepts "Congo" for either Congo (owner decision)', () => {
    expect(country('Congo', 'CG').result).toBe('exact');
    expect(country('Congo', 'CD').result).toBe('exact');
  });
  it('ignores a leading "the" and spacing', () => {
    expect(country('the Gambia', 'GM').result).toBe('exact');
    expect(country('ElSalvador', 'SV').result).toBe('exact');
  });
  it('rejects empty answers', () => expect(country('  ', 'FR').result).toBe('wrong'));
});

describe('capital answers', () => {
  it('accepts a capital with accents typed without them', () => expect(capital('Brasilia', 'BR').result).toBe('exact'));
  it('accepts alternative spellings', () => {
    expect(capital('Nay Pyi Taw', 'MM').result).toBe('exact');
    expect(capital('Sri Jayewardenepura Kotte', 'LK').result).toBe('exact');
    expect(capital('Saint Georges', 'GD').result).toBe('exact');
  });
  it('forgives a typo', () => expect(capital('Naypyidow', 'MM').result).toBe('typo'));
  it('accepts both capitals of Eswatini', () => {
    expect(capital('Mbabane', 'SZ').result).toBe('exact');
    expect(capital('Lobamba', 'SZ').result).toBe('exact');
  });
  it('does not accept non-capital cities', () => {
    expect(capital('Sydney', 'AU').result).toBe('wrong');
    expect(capital('Lagos', 'NG').result).toBe('wrong');
    expect(capital('Abidjan', 'CI').result).toBe('wrong');
    expect(capital('La Paz', 'BO').result).toBe('wrong');
  });
  it('knows when you named the capital of another country', () => {
    expect(capital('Vienna', 'CH')).toMatchObject({ result: 'wrong', matchedDisplay: 'Vienna' });
  });
});
