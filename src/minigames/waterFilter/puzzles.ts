/**
 * Water Filter's tables (98-new-games.md, section 4.4), made and solved by
 * tools/water-filter/gen.mjs: a bank for each tier and number of colors. `cans`: what
 * each color's canteen starts with, from the bottom up. `a` is the first color's
 * water, and a capital is a muddy layer. `answer`: the quickest there is, `moves`
 * pours long, each from one canteen to another: the colors in order, then the spares,
 * then the filter.
 */
export interface WaterPuzzle {
  cans: readonly string[];
  moves: number;
  answer: string;
}
type Bank = Readonly<Record<number, readonly WaterPuzzle[]>>;

const TIER_1: Bank = {
  3: [
    { cans: ['aac', 'abc', 'cbb'], moves: 6, answer: '23 12 13 02 10 31' },
    { cans: ['ccb', 'abb', 'caa'], moves: 6, answer: '13 21 03 02 10 31' },
    { cans: ['acc', 'bcb', 'baa'], moves: 6, answer: '03 20 12 13 21 32' },
    { cans: ['bca', 'baa', 'ccb'], moves: 6, answer: '13 21 03 02 01 30' },
    { cans: ['bcc', 'baa', 'abc'], moves: 7, answer: '23 03 20 12 01 20 32' },
    { cans: ['abc', 'bac', 'cba'], moves: 7, answer: '13 21 03 02 10 21 32' },
    { cans: ['cca', 'bba', 'bca'], moves: 7, answer: '23 13 03 20 21 02 30' },
    { cans: ['cca', 'cbb', 'baa'], moves: 7, answer: '23 12 03 10 21 02 30' },
    { cans: ['baa', 'cbc', 'cba'], moves: 8, answer: '23 03 20 12 10 12 01 30' },
    { cans: ['aba', 'abc', 'bcc'], moves: 8, answer: '23 13 12 01 02 10 21 32' },
    { cans: ['bbc', 'cca', 'aba'], moves: 8, answer: '23 13 01 20 23 12 01 30' },
    { cans: ['cca', 'bcb', 'aab'], moves: 8, answer: '13 14 21 02 04 20 42 31' },
  ],
  4: [
    { cans: ['aba', 'bcc', 'dac', 'ddb'], moves: 8, answer: '24 14 31 02 01 20 23 42' },
    { cans: ['aac', 'bdc', 'ddc', 'bba'], moves: 8, answer: '24 14 12 04 30 31 23 42' },
    { cans: ['aba', 'adb', 'cdb', 'dcc'], moves: 9, answer: '24 14 21 32 13 01 04 10 41' },
    { cans: ['caa', 'bcd', 'dda', 'cbb'], moves: 9, answer: '24 12 04 10 31 30 23 02 40' },
    { cans: ['adc', 'bab', 'ddb', 'cca'], moves: 10, answer: '14 31 03 35 03 24 23 52 10 41' },
    { cans: ['cac', 'bbd', 'aad', 'cdb'], moves: 10, answer: '24 14 31 34 03 02 03 20 32 43' },
    { cans: ['aba', 'bda', 'cdc', 'dbc'], moves: 10, answer: '14 04 35 30 25 23 52 13 01 40' },
    { cans: ['baa', 'ddb', 'bcc', 'cda'], moves: 10, answer: '34 04 10 31 23 20 32 13 01 40' },
    { cans: ['cbd', 'acb', 'bdd', 'aac'], moves: 11, answer: '24 12 31 04 02 10 13 21 02 30 43' },
    { cans: ['cdb', 'abd', 'daa', 'ccb'], moves: 11, answer: '34 04 10 14 21 02 30 23 02 10 41' },
    { cans: ['dac', 'bca', 'cda', 'bdb'], moves: 11, answer: '24 14 01 04 20 12 31 30 31 03 40' },
    { cans: ['bbc', 'dad', 'cda', 'cba'], moves: 11, answer: '34 24 12 14 21 02 30 32 13 01 40' },
  ],
  5: [
    {
      cans: ['aee', 'ddb', 'cbe', 'caa', 'bdc'],
      moves: 11,
      answer: '25 12 05 30 43 41 24 32 13 41 54',
    },
    {
      cans: ['acd', 'bea', 'cea', 'bbd', 'ecd'],
      moves: 11,
      answer: '45 35 05 04 20 10 21 42 14 31 53',
    },
    {
      cans: ['bbe', 'cae', 'aad', 'dde', 'bcc'],
      moves: 11,
      answer: '35 23 15 12 41 05 04 20 12 41 54',
    },
    {
      cans: ['ecd', 'ccd', 'bde', 'aaa', 'ebb'],
      moves: 12,
      answer: '05 06 20 25 42 04 30 13 16 21 62 53',
    },
    {
      cans: ['dbb', 'add', 'ecc', 'eac', 'bea'],
      moves: 13,
      answer: '35 43 25 42 04 10 31 32 03 10 41 24 52',
    },
    {
      cans: ['aba', 'ccd', 'edb', 'abe', 'ecd'],
      moves: 13,
      answer: '45 15 41 34 23 25 24 12 31 03 01 30 53',
    },
    {
      cans: ['ade', 'cdb', 'bbe', 'dce', 'aca'],
      moves: 13,
      answer: '35 25 12 05 10 13 21 32 03 40 42 40 54',
    },
    {
      cans: ['aad', 'cea', 'ebb', 'ecb', 'cdd'],
      moves: 13,
      answer: '05 10 36 26 45 43 24 32 34 53 14 12 61',
    },
    {
      cans: ['bcb', 'cdd', 'eac', 'dea', 'bae'],
      moves: 14,
      answer: '35 43 45 04 20 25 32 13 01 40 24 12 01 50',
    },
    {
      cans: ['ccd', 'bad', 'bae', 'acd', 'ebe'],
      moves: 14,
      answer: '15 05 46 26 35 30 23 42 64 13 21 02 30 53',
    },
    {
      cans: ['ecc', 'bab', 'adc', 'bed', 'dea'],
      moves: 14,
      answer: '25 32 05 30 13 41 40 24 12 31 43 04 20 52',
    },
    {
      cans: ['ebc', 'bec', 'dde', 'aca', 'abd'],
      moves: 14,
      answer: '15 21 42 05 40 34 35 43 14 01 04 30 23 52',
    },
  ],
  6: [
    {
      cans: ['ebc', 'bba', 'fee', 'caa', 'fdd', 'dcf'],
      moves: 14,
      answer: '36 16 03 01 20 52 53 45 24 32 53 45 04 60',
    },
    {
      cans: ['fea', 'cee', 'bbb', 'afc', 'cad', 'fdd'],
      moves: 15,
      answer: '06 07 17 31 30 36 53 43 46 14 21 42 74 05 60',
    },
    {
      cans: ['abb', 'fda', 'ccd', 'efe', 'ace', 'fbd'],
      moves: 15,
      answer: '06 10 51 56 47 37 35 37 23 42 40 74 13 15 61',
    },
    {
      cans: ['cfc', 'bba', 'bfc', 'dfa', 'eed', 'eda'],
      moves: 15,
      answer: '06 07 20 06 50 45 30 37 53 54 75 25 10 21 62',
    },
    {
      cans: ['bed', 'acc', 'afb', 'ddf', 'eaf', 'bec'],
      moves: 16,
      answer: '16 17 21 56 42 47 54 51 35 25 72 03 04 01 20 62',
    },
    {
      cans: ['bfd', 'cbc', 'edd', 'cee', 'baa', 'aff'],
      moves: 16,
      answer: '06 07 57 45 40 34 26 24 32 63 12 10 12 01 50 75',
    },
    {
      cans: ['fea', 'bac', 'cba', 'dff', 'bde', 'edc'],
      moves: 16,
      answer: '06 40 57 54 26 17 16 21 72 05 30 43 41 54 05 60',
    },
    {
      cans: ['bfc', 'bea', 'fec', 'dfb', 'eaa', 'dcd'],
      moves: 16,
      answer: '26 06 47 24 17 14 31 32 53 56 53 25 62 05 01 70',
    },
    {
      cans: ['efc', 'fac', 'ddb', 'aee', 'dbc', 'baf'],
      moves: 17,
      answer: '46 16 06 50 51 54 05 30 13 15 41 21 42 04 30 23 62',
    },
    {
      cans: ['efa', 'bfa', 'dfb', 'dcc', 'dec', 'eab'],
      moves: 17,
      answer: '16 06 10 21 47 37 51 56 54 25 23 72 05 40 43 04 60',
    },
    {
      cans: ['abc', 'ace', 'feb', 'fdb', 'eaf', 'ddc'],
      moves: 17,
      answer: '06 20 12 16 47 14 56 31 35 73 01 40 24 32 53 25 62',
    },
    {
      cans: ['eda', 'cfc', 'bde', 'cea', 'ffa', 'dbb'],
      moves: 17,
      answer: '46 36 23 06 20 52 05 30 13 14 13 21 32 53 45 04 60',
    },
  ],
};

const TIER_2: Bank = {
  3: [
    { cans: ['baab', 'aacc', 'ccbb'], moves: 7, answer: '23 12 03 01 03 10 31' },
    { cans: ['abba', 'bccc', 'abac'], moves: 8, answer: '23 13 02 01 20 21 20 32' },
    { cans: ['aabb', 'cabc', 'ccba'], moves: 8, answer: '03 20 23 12 13 10 12 31' },
    { cans: ['baac', 'bcca', 'cabb'], moves: 8, answer: '13 01 03 20 23 12 01 30' },
    { cans: ['ccbc', 'aabc', 'bbaa'], moves: 9, answer: '13 03 10 21 02 03 10 21 32' },
    { cans: ['abba', 'cbaa', 'bccc'], moves: 9, answer: '03 04 10 14 21 24 12 41 30' },
    { cans: ['aabc', 'cabb', 'cacb'], moves: 9, answer: '23 13 02 03 10 21 20 12 31' },
    { cans: ['caab', 'bbcb', 'caac'], moves: 9, answer: '03 04 20 24 13 12 31 02 40' },
    { cans: ['bcac', 'ccab', 'aabb'], moves: 10, answer: '23 13 12 01 02 01 03 20 12 31' },
    { cans: ['bcbb', 'ccaa', 'baca'], moves: 10, answer: '23 13 21 23 02 01 20 12 01 30' },
    { cans: ['ccbb', 'acab', 'aacb'], moves: 10, answer: '23 13 03 20 12 10 21 02 10 31' },
    { cans: ['accc', 'acba', 'babb'], moves: 10, answer: '03 10 24 20 42 12 13 10 21 32' },
  ],
  4: [
    {
      cans: ['cdbc', 'dabb', 'ccdd', 'aaab'],
      moves: 11,
      answer: '34 14 13 21 02 04 01 02 30 13 41',
    },
    {
      cans: ['adcc', 'bbba', 'acda', 'ddcb'],
      moves: 11,
      answer: '04 05 20 52 10 31 34 23 24 20 42',
    },
    {
      cans: ['ccbb', 'abac', 'caad', 'dbdd'],
      moves: 12,
      answer: '04 10 35 25 12 31 53 14 21 02 10 41',
    },
    {
      cans: ['abdd', 'badc', 'ccbc', 'aadb'],
      moves: 12,
      answer: '04 30 34 25 20 52 12 14 13 01 30 43',
    },
    {
      cans: ['ccbd', 'dccb', 'aabd', 'daab'],
      moves: 13,
      answer: '04 10 15 21 32 14 21 32 43 01 05 20 52',
    },
    {
      cans: ['bcac', 'bbab', 'cdda', 'addc'],
      moves: 13,
      answer: '04 20 25 42 32 35 03 02 10 13 01 30 53',
    },
    {
      cans: ['bccb', 'cbaa', 'bdac', 'dadd'],
      moves: 13,
      answer: '14 01 20 24 32 34 23 21 02 10 12 01 40',
    },
    {
      cans: ['ccca', 'aadb', 'badc', 'dbdb'],
      moves: 13,
      answer: '34 14 31 34 13 01 20 23 21 24 02 10 41',
    },
    {
      cans: ['bbdb', 'dcab', 'caac', 'addc'],
      moves: 14,
      answer: '04 05 10 04 10 31 53 21 20 12 31 30 13 41',
    },
    {
      cans: ['cdda', 'babc', 'bbac', 'addc'],
      moves: 14,
      answer: '04 05 30 35 43 20 23 10 12 13 21 02 30 53',
    },
    {
      cans: ['ddad', 'cbab', 'dccc', 'abab'],
      moves: 14,
      answer: '34 14 31 34 13 14 21 02 03 02 30 23 12 41',
    },
    {
      cans: ['badd', 'dacc', 'dacc', 'bbab'],
      moves: 14,
      answer: '14 15 01 24 20 12 31 35 31 23 42 05 01 50',
    },
  ],
  5: [
    {
      cans: ['ceeb', 'bbed', 'caab', 'dcca', 'aded'],
      moves: 15,
      answer: '15 16 21 45 32 01 40 54 06 30 43 24 02 40 64',
    },
    {
      cans: ['caad', 'cbee', 'addd', 'cbbb', 'acee'],
      moves: 15,
      answer: '15 16 36 45 43 31 23 42 54 03 02 01 20 12 61',
    },
    {
      cans: ['bacd', 'aedd', 'bbee', 'dccc', 'aeab'],
      moves: 16,
      answer: '15 21 42 05 16 41 46 14 21 32 53 02 04 01 40 64',
    },
    {
      cans: ['ecca', 'bddd', 'baba', 'cbad', 'eece'],
      moves: 16,
      answer: '25 05 36 35 32 30 63 13 21 25 21 02 40 42 04 50',
    },
    {
      cans: ['bbbc', 'aded', 'acee', 'dcbd', 'ecaa'],
      moves: 16,
      answer: '15 16 31 26 15 41 24 12 31 04 01 20 42 64 32 53',
    },
    {
      cans: ['ceee', 'aeab', 'dadb', 'dcca', 'cbdb'],
      moves: 17,
      answer: '45 25 42 45 15 31 43 04 30 23 12 14 21 23 02 10 51',
    },
    {
      cans: ['badc', 'daae', 'cdcb', 'bdac', 'eeeb'],
      moves: 17,
      answer: '25 02 26 36 45 14 02 03 05 30 32 35 23 62 10 13 51',
    },
    {
      cans: ['abba', 'abee', 'accd', 'cebd', 'cdde'],
      moves: 17,
      answer: '35 25 46 45 24 16 13 12 31 36 43 64 02 01 20 32 53',
    },
    {
      cans: ['cdbd', 'bbca', 'ceed', 'adba', 'acee'],
      moves: 17,
      answer: '25 05 46 26 42 34 30 35 43 64 13 12 01 05 02 30 53',
    },
    {
      cans: ['bead', 'ecac', 'bbaa', 'bddc', 'ceed'],
      moves: 18,
      answer: '05 06 26 45 40 34 35 32 53 14 16 14 01 20 42 14 01 60',
    },
    {
      cans: ['bbba', 'aebd', 'ecde', 'daac', 'cdec'],
      moves: 18,
      answer: '35 03 36 13 45 24 23 25 42 43 45 10 14 16 01 60 24 52',
    },
    {
      cans: ['cdba', 'cbeb', 'eaec', 'dddc', 'aabe'],
      moves: 18,
      answer: '05 10 41 46 45 14 16 31 21 24 25 24 12 61 01 03 02 50',
    },
  ],
  6: [
    {
      cans: ['aaeb', 'dbde', 'ccef', 'dfdb', 'eafc', 'fabc'],
      moves: 19,
      answer: '06 10 57 47 36 56 31 43 45 23 24 72 04 50 35 13 16 13 61',
    },
    {
      cans: ['abed', 'dfaa', 'ccfa', 'beef', 'ecbb', 'dcdf'],
      moves: 19,
      answer: '16 31 17 01 57 51 26 27 52 15 41 42 34 31 53 75 04 01 60',
    },
    {
      cans: ['edec', 'acbf', 'ceeb', 'bbcf', 'affd', 'aadd'],
      moves: 20,
      answer: '16 21 57 47 36 46 54 65 03 02 07 20 32 13 12 41 04 10 31 73',
    },
    {
      cans: ['acfc', 'bbff', 'cedf', 'edae', 'abae', 'cbdd'],
      moves: 20,
      answer: '06 20 57 27 42 32 43 54 56 15 41 34 37 23 62 05 02 40 34 73',
    },
    {
      cans: ['ceca', 'bfdf', 'bffb', 'ceed', 'eadc', 'baad'],
      moves: 21,
      answer: '06 40 54 56 25 12 31 57 25 27 02 30 32 43 46 13 15 71 04 02 60',
    },
    {
      cans: ['adba', 'bcfc', 'ebef', 'aadc', 'ebff', 'edcd'],
      moves: 21,
      answer: '36 16 21 57 56 57 52 45 37 15 16 41 24 21 24 62 03 01 07 30 73',
    },
    {
      cans: ['dcdf', 'dabb', 'aabb', 'dcfe', 'aece', 'fcfe'],
      moves: 21,
      answer: '26 16 12 57 47 37 53 54 35 43 47 24 32 13 61 05 03 02 03 40 74',
    },
    {
      cans: ['dcac', 'cabf', 'eade', 'bbec', 'ebda', 'fffd'],
      moves: 21,
      answer: '06 40 54 15 47 41 36 34 24 27 13 01 06 07 20 24 62 10 12 31 73',
    },
    {
      cans: ['fdab', 'bbaf', 'efcd', 'eaec', 'fadd', 'eccb'],
      moves: 22,
      answer: '26 32 27 12 46 14 51 57 53 25 32 01 04 06 05 40 45 30 34 63 24 72',
    },
    {
      cans: ['beea', 'eddc', 'cdec', 'fafb', 'bdaf', 'fbca'],
      moves: 22,
      answer: '06 07 30 56 43 46 25 27 24 52 50 35 36 35 43 40 74 12 13 14 01 60',
    },
    {
      cans: ['febc', 'eaba', 'ddfa', 'bbcf', 'eecf', 'dcad'],
      moves: 22,
      answer: '16 07 10 21 32 37 03 16 10 31 53 56 57 53 45 47 25 23 72 04 05 60',
    },
    {
      cans: ['adad', 'cffc', 'affe', 'eedc', 'bdbe', 'cbab'],
      moves: 22,
      answer: '36 03 47 54 50 45 34 37 43 54 56 27 25 16 15 61 02 03 20 12 41 74',
    },
  ],
};

const TIER_3: Bank = {
  4: [
    {
      cans: ['aacd', 'bbCd', 'ddbc', 'cBaa'],
      moves: 13,
      answer: '14 16 04 20 21 24 62 02 30 36 61 32 43',
    },
    {
      cans: ['ccbC', 'bbda', 'ddAb', 'caad'],
      moves: 14,
      answer: '06 20 64 26 32 13 12 01 04 60 30 34 23 42',
    },
    {
      cans: ['acca', 'dddB', 'cbBc', 'abda'],
      moves: 14,
      answer: '16 34 31 63 04 20 26 32 34 13 61 21 02 40',
    },
    {
      cans: ['cbca', 'bbDa', 'dddb', 'ccaA'],
      moves: 14,
      answer: '36 03 34 64 14 16 21 62 03 01 30 23 02 40',
    },
    {
      cans: ['ddbb', 'bcDa', 'adcc', 'aacB'],
      moves: 15,
      answer: '04 05 10 36 64 16 65 21 25 20 32 30 53 12 41',
    },
    {
      cans: ['acab', 'dccd', 'cabb', 'dBAd'],
      moves: 15,
      answer: '14 15 31 36 14 21 62 36 61 43 01 02 05 20 52',
    },
    {
      cans: ['accd', 'cbdC', 'bbaa', 'adbD'],
      moves: 15,
      answer: '36 64 16 14 31 34 23 12 04 10 21 62 02 30 43',
    },
    {
      cans: ['cadd', 'bbcD', 'Caab', 'cabd'],
      moves: 15,
      answer: '16 64 34 23 04 02 01 20 26 62 12 31 30 32 43',
    },
    {
      cans: ['ddaa', 'Cbcc', 'dbca', 'bbDa'],
      moves: 16,
      answer: '24 04 25 15 34 36 60 23 20 52 13 16 62 31 03 40',
    },
    {
      cans: ['bcbb', 'dDca', 'bdaC', 'dcaa'],
      moves: 16,
      answer: '34 14 13 16 61 26 24 21 02 30 13 21 62 02 01 40',
    },
    {
      cans: ['DdcB', 'ddbc', 'aaac', 'bcab'],
      moves: 16,
      answer: '06 10 31 34 23 24 32 63 13 02 10 31 03 06 63 40',
    },
    {
      cans: ['caab', 'bcAc', 'bdda', 'dcBd'],
      moves: 16,
      answer: '04 20 32 36 13 05 30 64 23 42 16 65 10 21 02 50',
    },
  ],
  5: [
    {
      cans: ['ddeD', 'bbac', 'aaCd', 'beec', 'bcea'],
      moves: 18,
      answer: '07 05 70 20 27 42 45 34 35 14 12 31 03 20 72 42 41 54',
    },
    {
      cans: ['eBbb', 'acde', 'cceD', 'abaa', 'ddce'],
      moves: 18,
      answer: '27 12 71 45 25 42 14 12 31 03 07 05 10 71 31 30 43 54',
    },
    {
      cans: ['abbc', 'aada', 'beed', 'Dcce', 'ecDb'],
      moves: 18,
      answer: '05 40 47 45 34 35 76 37 76 63 23 24 02 10 13 10 21 52',
    },
    {
      cans: ['adde', 'cAee', 'acbe', 'ddcb', 'Bbca'],
      moves: 18,
      answer: '25 32 15 17 31 05 03 70 40 41 24 21 20 12 41 47 71 54',
    },
    {
      cans: ['eacB', 'bcCe', 'ddab', 'daee', 'cbda'],
      moves: 19,
      answer: '35 43 15 17 71 07 01 03 05 30 43 74 24 20 23 12 41 42 54',
    },
    {
      cans: ['aebb', 'adac', 'cBce', 'Dbda', 'eced'],
      moves: 19,
      answer: '45 24 12 31 35 03 40 24 27 42 04 10 15 10 71 31 37 75 53',
    },
    {
      cans: ['bbEd', 'eabd', 'cdaa', 'eedc', 'acBc'],
      moves: 19,
      answer: '15 05 07 10 21 25 42 32 35 73 47 70 42 14 13 01 40 34 53',
    },
    {
      cans: ['ebaa', 'edbe', 'bAda', 'Bdde', 'cccc'],
      moves: 19,
      answer: '05 06 30 25 10 16 31 37 76 23 27 75 62 13 10 21 42 04 50',
    },
    {
      cans: ['deAc', 'ebbb', 'aeDa', 'ccdd', 'baec'],
      moves: 20,
      answer: '05 07 76 26 45 27 42 46 14 12 41 24 62 04 70 30 35 03 20 52',
    },
    {
      cans: ['edab', 'dbAc', 'ceeb', 'daca', 'cdEb'],
      moves: 20,
      answer: '45 47 25 72 05 30 13 17 15 41 34 03 01 20 42 04 70 30 13 51',
    },
    {
      cans: ['bbee', 'ecbe', 'aCac', 'dadb', 'aCdd'],
      moves: 20,
      answer: '05 30 46 47 36 34 63 15 10 71 21 24 27 24 72 12 15 01 40 54',
    },
    {
      cans: ['ebAd', 'bbce', 'Ccdb', 'aaed', 'eadc'],
      moves: 20,
      answer: '05 07 20 25 42 45 74 26 27 76 62 35 13 12 01 30 43 04 30 53',
    },
  ],
  6: [
    {
      cans: ['aade', 'cdbb', 'ffbA', 'cDbf', 'fdea', 'eecc'],
      moves: 22,
      answer: '16 17 51 28 26 32 36 05 07 80 40 45 74 38 31 83 43 42 54 25 12 61',
    },
    {
      cans: ['dbbb', 'aaaf', 'ccea', 'befe', 'fDeD', 'cfdc'],
      moves: 22,
      answer: '16 21 32 36 23 52 37 03 48 47 05 10 31 83 53 65 48 83 54 52 45 74',
    },
    {
      cans: ['edee', 'dffc', 'Afdd', 'ccbb', 'aecf', 'abBa'],
      moves: 22,
      answer: '46 14 16 21 26 28 42 04 01 40 84 54 58 35 32 13 81 51 45 04 50 65',
    },
    {
      cans: ['Ddbb', 'eeaf', 'dfcf', 'dbbc', 'aEaa', 'fcec'],
      moves: 22,
      answer: '16 17 47 48 81 47 26 52 54 25 26 14 01 20 52 65 32 31 03 08 83 70',
    },
    {
      cans: ['bbaf', 'eeeb', 'dedB', 'afFc', 'fcda', 'adcc'],
      moves: 23,
      answer: '56 36 38 83 28 25 03 40 45 46 34 03 80 10 21 52 53 45 14 01 30 23 62',
    },
    {
      cans: ['fecc', 'dcdD', 'fbbf', 'debc', 'eabf', 'aaAe'],
      moves: 23,
      answer: '06 50 58 85 18 57 45 81 36 34 30 25 13 16 13 41 47 21 25 62 04 05 70',
    },
    {
      cans: ['afdc', 'acfe', 'bffA', 'badd', 'cCee', 'edbb'],
      moves: 23,
      answer: '06 07 37 28 83 20 52 57 45 48 86 46 54 14 15 16 31 32 73 05 10 21 62',
    },
    {
      cans: ['adcd', 'cbac', 'dBfB', 'aeec', 'fbda', 'ffee'],
      moves: 23,
      answer: '06 10 41 37 07 28 06 10 81 46 14 17 41 42 54 34 30 63 25 28 81 23 72',
    },
    {
      cans: ['fedd', 'adcc', 'bebf', 'FfcC', 'aaed', 'bbae'],
      moves: 24,
      answer: '06 50 17 41 40 54 38 87 37 23 25 16 41 24 52 35 38 85 63 04 05 10 21 72',
    },
    {
      cans: ['dDde', 'aecc', 'bEfb', 'cdba', 'faae', 'fcbf'],
      moves: 24,
      answer: '26 52 56 15 41 34 36 01 03 08 83 30 53 25 28 26 32 03 40 45 84 14 10 61',
    },
    {
      cans: ['Cfad', 'baAd', 'ebcd', 'cbff', 'edec', 'feba'],
      moves: 24,
      answer: '06 50 07 30 53 26 42 54 16 18 87 17 31 23 21 42 46 24 32 63 05 08 82 70',
    },
    {
      cans: ['edcf', 'bbCF', 'ddfb', 'cfaa', 'dace', 'ebea'],
      moves: 24,
      answer: '16 18 21 02 57 45 40 47 37 23 24 82 68 02 04 50 51 50 85 35 32 43 04 70',
    },
  ],
};

const TIER_4: Bank = {
  4: [
    {
      cans: ['aDdb', 'ccBa', 'ccDA', 'abbd'],
      moves: 16,
      answer: '34 03 04 05 54 25 50 25 54 10 15 12 51 31 30 43',
    },
    {
      cans: ['AbCa', 'dddB', 'dbAb', 'accc'],
      moves: 17,
      answer: '15 54 24 25 24 21 32 53 03 05 52 04 05 53 30 13 41',
    },
    {
      cans: ['ddbB', 'babd', 'dAaa', 'CCcc'],
      moves: 17,
      answer: '24 25 54 12 05 10 14 51 01 20 32 35 52 35 52 03 40',
    },
    {
      cans: ['abac', 'bdBa', 'cdBA', 'dCcd'],
      moves: 17,
      answer: '25 54 25 32 14 03 04 50 15 50 21 32 35 52 13 01 40',
    },
    {
      cans: ['DccB', 'cbdd', 'cDaa', 'Aabb'],
      moves: 18,
      answer: '05 54 34 23 25 20 52 12 14 01 05 52 30 35 50 23 12 41',
    },
    {
      cans: ['Cdca', 'bcbA', 'daac', 'dbBD'],
      moves: 18,
      answer: '15 54 35 04 20 24 52 35 53 13 01 20 12 31 03 05 52 40',
    },
    {
      cans: ['cabD', 'adBd', 'cDaa', 'bBcc'],
      moves: 18,
      answer: '05 54 14 15 50 14 21 25 54 32 35 53 03 01 02 10 31 43',
    },
    {
      cans: ['cbbD', 'cAcd', 'aadB', 'dcbA'],
      moves: 18,
      answer: '25 12 54 35 34 31 23 52 05 53 04 10 15 52 01 20 12 41',
    },
    {
      cans: ['DbdA', 'abBa', 'cbdA', 'cccd'],
      moves: 19,
      answer: '05 54 25 54 14 15 02 10 14 31 21 20 32 13 51 01 05 53 40',
    },
    {
      cans: ['Dbcd', 'cAba', 'cbDb', 'dCaa'],
      moves: 19,
      answer: '34 35 14 21 03 50 25 53 12 15 54 15 21 52 02 01 05 53 40',
    },
    {
      cans: ['DaaC', 'bDDa', 'bacc', 'bdcb'],
      moves: 19,
      answer: '05 54 24 02 05 20 32 34 53 10 15 53 15 21 42 54 34 31 43',
    },
    {
      cans: ['bcCd', 'Dabc', 'dbDc', 'aaaB'],
      moves: 19,
      answer: '24 25 14 21 52 02 05 54 35 04 50 10 13 15 52 01 30 23 42',
    },
  ],
  5: [
    {
      cans: ['adbc', 'abcC', 'bbcE', 'eDeE', 'aadd'],
      moves: 21,
      answer: '16 01 15 65 36 63 26 25 12 02 40 41 64 34 36 34 63 03 10 21 52',
    },
    {
      cans: ['aaeb', 'eeaD', 'bcce', 'ADcB', 'ddcb'],
      moves: 21,
      answer: '06 20 25 62 42 45 36 62 35 36 64 36 43 04 60 16 63 10 14 21 52',
    },
    {
      cans: ['aeCc', 'addd', 'beba', 'eeCc', 'BadB'],
      moves: 21,
      answer: '35 36 65 05 06 65 46 30 43 24 62 13 41 46 04 10 61 21 24 21 52',
    },
    {
      cans: ['adbe', 'ddca', 'ccaC', 'dBeB', 'Aeeb'],
      moves: 21,
      answer: '26 12 61 36 65 45 34 36 65 06 05 03 20 12 13 51 65 45 46 60 54',
    },
    {
      cans: ['eEEd', 'eabb', 'dacc', 'ddAc', 'bBac'],
      moves: 22,
      answer: '45 35 25 42 46 64 36 14 21 23 03 62 12 06 61 06 61 10 41 04 20 52',
    },
    {
      cans: ['bdbd', 'cecB', 'aaaA', 'edeB', 'Dcce'],
      moves: 22,
      answer: '16 65 36 65 43 26 62 14 31 03 05 30 13 41 46 34 63 03 05 20 12 51',
    },
    {
      cans: ['aecc', 'Ebae', 'dbBD', 'bcdd', 'aecA'],
      moves: 22,
      answer: '26 65 35 26 62 46 34 23 25 42 14 02 40 41 04 60 10 13 16 64 31 53',
    },
    {
      cans: ['cdde', 'aeed', 'aBeB', 'cAba', 'dccB'],
      moves: 22,
      answer: '26 02 10 25 15 31 63 26 12 61 46 61 31 36 62 43 04 03 20 32 43 54',
    },
    {
      cans: ['bccE', 'dEed', 'cabc', 'daeA', 'Bdba'],
      moves: 23,
      answer: '06 20 65 36 35 63 43 42 14 15 16 65 14 21 26 02 01 60 30 43 46 61 54',
    },
    {
      cans: ['aabc', 'eadb', 'bdCE', 'Adec', 'Ecbd'],
      moves: 23,
      answer: '26 35 63 26 65 42 05 40 45 46 64 34 32 36 23 12 13 61 02 10 14 21 52',
    },
    {
      cans: ['aAdb', 'bdeE', 'dbae', 'ecaC', 'Ccdb'],
      moves: 23,
      answer: '16 21 15 65 36 23 42 41 64 02 01 06 60 30 34 35 13 21 23 42 46 62 54',
    },
    {
      cans: ['aEcd', 'dCeb', 'caBb', 'edAa', 'dbce'],
      moves: 23,
      answer: '25 26 65 32 36 62 15 41 03 04 06 20 42 45 43 64 14 16 62 31 34 13 51',
    },
  ],
  6: [
    {
      cans: ['ecAa', 'ffcc', 'BdbB', 'daee', 'aecF', 'bddf'],
      moves: 24,
      answer: '47 46 34 16 71 51 03 07 06 40 43 04 70 30 53 27 52 15 71 21 23 27 71 62',
    },
    {
      cans: ['bceF', 'bBfD', 'cfad', 'bcdd', 'eeea', 'fAca'],
      moves: 24,
      answer: '17 76 36 26 52 53 57 51 75 45 25 12 17 71 07 04 03 01 50 75 25 32 31 63',
    },
    {
      cans: ['ddbC', 'ebCa', 'beea', 'dcea', 'ffdA', 'fcFb'],
      moves: 24,
      answer: '07 50 36 26 32 73 57 53 75 47 76 16 17 01 40 45 24 12 14 21 72 32 03 60',
    },
    {
      cans: ['cced', 'ddfa', 'BbcA', 'bfbe', 'caaF', 'fDee'],
      moves: 24,
      answer: '27 76 47 46 42 54 34 16 71 57 15 71 01 04 20 32 35 32 13 21 27 71 02 60',
    },
    {
      cans: ['bccD', 'beCe', 'afed', 'ddAe', 'Fbfb', 'caaf'],
      moves: 25,
      answer: '36 37 23 26 52 75 16 07 73 17 70 16 41 42 41 47 64 76 26 52 05 01 20 52 65',
    },
    {
      cans: ['Dcde', 'eccc', 'fdDa', 'efaf', 'fbaa', 'BbbE'],
      moves: 26,
      answer: '57 46 45 34 36 34 73 26 27 03 20 24 12 31 73 03 02 07 60 46 14 73 51 57 71 65',
    },
    {
      cans: ['cCde', 'bbdf', 'efaa', 'bFCa', 'dBfa', 'eced'],
      moves: 26,
      answer: '46 36 26 42 47 54 12 14 71 05 04 07 70 37 70 37 31 43 54 50 54 75 25 24 02 60',
    },
    {
      cans: ['Caaa', 'Bcec', 'bedd', 'fdEf', 'dacE', 'fbbf'],
      moves: 26,
      answer: '06 07 70 47 40 46 24 72 10 12 10 17 71 57 51 75 35 37 34 35 43 74 24 21 02 60',
    },
    {
      cans: ['efac', 'bFaB', 'dbFc', 'ebfE', 'aace', 'dddc'],
      moves: 27,
      answer: '37 76 46 24 27 73 17 72 07 01 30 32 36 73 53 43 14 17 21 25 32 53 75 05 06 40 64',
    },
    {
      cans: ['cdEa', 'Bccc', 'dade', 'efbf', 'fafA', 'Dbeb'],
      moves: 27,
      answer: '16 17 71 51 47 34 31 43 74 25 04 07 02 06 40 34 73 53 51 57 45 34 73 23 20 23 62',
    },
    {
      cans: ['beaa', 'dffb', 'eaed', 'caeC', 'ccbD', 'fFDb'],
      moves: 27,
      answer: '47 54 76 57 76 57 75 26 17 15 16 71 41 37 74 23 02 30 37 43 04 01 70 20 24 32 63',
    },
    {
      cans: ['fFeD', 'bcfb', 'edaf', 'daee', 'cCaA', 'dbbc'],
      moves: 27,
      answer: '47 74 46 47 74 54 15 21 26 27 32 36 73 07 73 02 07 10 14 51 53 05 60 46 24 75 62',
    },
  ],
};

const TIER_5: Bank = {
  5: [
    {
      cans: ['aaae', 'EAdE', 'cDdd', 'bbbc', 'bEcc'],
      moves: 19,
      answer: '25 26 65 42 46 32 34 53 65 16 65 13 16 05 60 16 41 64 54',
    },
    {
      cans: ['eeee', 'ACdb', 'cAba', 'ddaC', 'bbCd'],
      moves: 20,
      answer: '36 23 12 41 65 46 65 24 26 52 65 35 13 16 62 16 41 04 60 50',
    },
    {
      cans: ['cabb', 'baaC', 'dcEc', 'ddDb', 'eeAE'],
      moves: 20,
      answer: '16 15 31 01 05 60 36 63 20 26 20 23 02 60 46 60 46 04 60 50',
    },
    {
      cans: ['dbaD', 'bdbb', 'ccEA', 'aeee', 'ccAD'],
      moves: 20,
      answer: '06 05 10 61 46 61 46 65 26 65 26 42 64 34 36 13 01 03 60 50',
    },
    {
      cans: ['bbeB', 'eecc', 'bcCe', 'dddA', 'AdaA'],
      moves: 21,
      answer: '06 20 15 01 60 26 25 20 62 52 36 65 46 65 45 43 46 14 01 60 50',
    },
    {
      cans: ['bbeA', 'daBd', 'cAeE', 'bccA', 'eddc'],
      moves: 21,
      answer: '06 65 36 65 43 26 62 14 16 15 41 24 04 60 26 32 30 13 01 60 50',
    },
    {
      cans: ['abbA', 'bEde', 'cedC', 'bdcc', 'EAad'],
      moves: 21,
      answer: '26 65 35 32 06 30 43 64 23 12 13 16 62 01 40 46 60 46 64 24 52',
    },
    {
      cans: ['cdbe', 'bdaA', 'cbaD', 'dAcB', 'eecE'],
      moves: 21,
      answer: '16 61 26 25 15 61 36 62 46 43 64 04 02 10 21 32 36 03 02 60 50',
    },
    {
      cans: ['aebD', 'bbDa', 'cdAA', 'edbE', 'ccec'],
      moves: 22,
      answer: '26 65 26 65 15 16 62 36 31 23 42 64 06 01 40 42 04 50 35 34 63 53',
    },
    {
      cans: ['dddb', 'cAae', 'cabE', 'dbCa', 'eCEb'],
      moves: 22,
      answer: '26 42 65 46 65 46 54 14 31 65 36 65 23 12 16 15 31 01 03 60 20 52',
    },
    {
      cans: ['aeaC', 'aBec', 'cbca', 'dbBd', 'eDdE'],
      moves: 22,
      answer: '06 20 12 25 65 46 61 34 36 63 32 43 46 63 14 16 01 04 10 61 21 52',
    },
    {
      cans: ['caaC', 'bBdD', 'aeed', 'dCeB', 'eabc'],
      moves: 22,
      answer: '16 21 15 65 16 61 36 61 32 36 53 65 45 41 06 40 24 02 05 20 62 52',
    },
  ],
  6: [
    {
      cans: ['fbaB', 'bDfc', 'Dcee', 'fccB', 'eDdf', 'aaae'],
      moves: 24,
      answer: '07 56 26 05 70 37 70 23 27 32 43 74 12 13 17 01 03 50 35 73 43 47 73 64',
    },
    {
      cans: ['ebaa', 'EabB', 'fffe', 'dCfe', 'bccA', 'cddD'],
      moves: 25,
      answer: '17 71 57 06 10 75 16 17 01 70 30 20 32 37 53 75 47 45 41 04 50 25 02 70 60',
    },
    {
      cans: ['CcdB', 'bddf', 'faab', 'aeeC', 'ecFf', 'dbeA'],
      moves: 25,
      answer: '57 56 25 72 07 75 37 36 23 42 12 01 70 47 72 04 07 30 13 51 53 25 72 42 64',
    },
    {
      cans: ['aaaE', 'ceBb', 'dbde', 'dDbC', 'ffca', 'cefF'],
      moves: 26,
      answer: '07 40 76 37 74 57 75 13 17 16 41 54 56 15 71 31 37 73 27 23 21 23 52 45 74 64',
    },
    {
      cans: ['fbbb', 'eeAe', 'CeFA', 'bdfA', 'dacc', 'fdcd'],
      moves: 27,
      answer: '27 76 37 76 27 73 12 17 76 21 27 72 42 47 54 52 54 35 34 03 05 40 14 31 03 70 60',
    },
    {
      cans: ['eAca', 'badc', 'ccdF', 'feFD', 'Dbbe', 'aebf'],
      moves: 27,
      answer: '27 76 56 37 72 37 43 54 35 63 26 12 73 16 01 02 07 71 50 15 41 47 04 50 35 73 63',
    },
    {
      cans: ['efdf', 'abaD', 'cdbC', 'bfbD', 'aeee', 'AfCc'],
      moves: 27,
      answer: '27 76 56 57 76 37 32 53 03 70 57 35 23 02 05 40 74 17 14 13 41 04 10 31 73 23 62',
    },
    {
      cans: ['ceAc', 'bDAe', 'ddaA', 'ecEf', 'dbbf', 'ffcb'],
      moves: 27,
      answer: '46 54 36 37 53 65 03 76 16 07 06 30 63 76 17 76 17 41 74 27 26 42 34 23 02 70 60',
    },
    {
      cans: ['aaEf', 'ecbA', 'ddde', 'Cbbc', 'abff', 'eCdF'],
      moves: 28,
      answer: '17 46 41 74 06 07 40 64 76 57 74 26 52 57 56 15 71 31 35 37 23 72 12 17 51 45 74 64',
    },
    {
      cans: ['aACb', 'ecDa', 'efaF', 'cfce', 'bedb', 'fbdD'],
      moves: 28,
      answer: '57 75 56 45 46 34 05 07 73 07 70 27 20 72 10 17 31 32 13 41 54 25 12 41 24 32 73 63',
    },
    {
      cans: ['aCbb', 'bceF', 'bdCa', 'defF', 'aeDd', 'efac'],
      moves: 28,
      answer: '17 76 37 76 36 31 43 47 73 14 51 25 27 71 23 27 12 71 01 07 72 50 57 45 40 54 75 65',
    },
    {
      cans: ['bbaf', 'caCF', 'dfdd', 'cbbA', 'eEde', 'afeC'],
      moves: 28,
      answer: '17 26 72 37 02 70 17 01 30 73 57 73 45 46 47 74 54 57 15 13 01 50 75 25 27 32 73 63',
    },
  ],
};

export const PUZZLES: Readonly<Record<1 | 2 | 3 | 4 | 5, Bank>> = {
  1: TIER_1,
  2: TIER_2,
  3: TIER_3,
  4: TIER_4,
  5: TIER_5,
};
