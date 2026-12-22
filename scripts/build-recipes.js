import fs from 'node:fs';
import path from 'node:path';
import { parseRecipe } from '../src/recipe-parser.js';

const root = process.cwd();
const sourceDir = path.join(root, 'assets', 'recipes');
const publicDir = path.join(root, 'public');
const recipeDir = path.join(publicDir, 'recipes');
fs.rmSync(recipeDir, { recursive: true, force: true });
fs.mkdirSync(recipeDir, { recursive: true });

const files = fs.existsSync(sourceDir)
  ? fs.readdirSync(sourceDir).filter((file) => /\.(md|markdown)$/i.test(file)).sort((a, b) => a.localeCompare(b))
  : [];

const recipes = [];
for (const file of files) {
  const markdown = fs.readFileSync(path.join(sourceDir, file), 'utf8');
  const recipe = parseRecipe(markdown, file);
  const id = file.replace(/\.(md|markdown)$/i, '').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  fs.copyFileSync(path.join(sourceDir, file), path.join(recipeDir, file));
  recipes.push({ id, file, title: recipe.title, sections: recipe.sections, warnings: recipe.warnings });
}
fs.writeFileSync(path.join(publicDir, 'recipes.json'), JSON.stringify(recipes, null, 2));
console.log(`Built ${recipes.length} recipes.`);
