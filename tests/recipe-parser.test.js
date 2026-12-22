import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseRecipe } from '../src/recipe-parser.js';

test('parses simple amounts and units', () => {
  assert.deepEqual(parseAmount('250 g'), { amount: 250, unit: 'g', isRange: false });
  assert.deepEqual(parseAmount('1 Messerspitze'), { amount: 1, unit: 'Messerspitze', isRange: false });
});

test('uses the upper bound of ranges', () => {
  assert.deepEqual(parseAmount('2-3 EL'), {
    amount: 3,
    lowerAmount: 2,
    upperAmount: 3,
    unit: 'EL',
    isRange: true,
  });
});

test('parses hashtags and normal markdown lists', () => {
  const recipe = parseRecipe(`# Test
#ingredients
- Mehl: 250 g
* Zucker: 1 Päckchen
`, 'fallback');
  assert.equal(recipe.title, 'Test');
  assert.equal(recipe.sections[0].tag, 'ingredients');
  assert.equal(recipe.sections[0].entries.length, 2);
  assert.equal(recipe.sections[0].entries[1].unit, 'Päckchen');
});

test('uses the filename when only structural headings exist', () => {
  const recipe = parseRecipe(`# Zeiten
- 10 min Vorbereitung
# Zutaten
#ingredients
- Mehl: 100 g

# Zubereitung & Backanleitung
1. Mischen
`, 'Zimtsterne.md');
  assert.equal(recipe.title, 'Zimtsterne');
});

test('supports an explicit YAML title', () => {
  const recipe = parseRecipe(`---
title: Meine Kekse
---
# Zutaten
#ingredients
- Mehl: 100 g
`, 'Fallback.md');
  assert.equal(recipe.title, 'Meine Kekse');
});

test('does not use a later section heading as recipe title', () => {
  const recipe = parseRecipe(`# Zutaten
#ingredients
- Mehl: 100 g

# Mokkaglasur
#ingredients
- Zucker: 50 g
`, 'Kaffee-Nuss-Guetzli.md');
  assert.equal(recipe.title, 'Kaffee-Nuss-Guetzli');
});
