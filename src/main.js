import './styles.css';
import packageInfo from '../package.json';
import { parseRecipe } from './recipe-parser.js';

const STORAGE_RECIPES = 'xcookies_uploaded_recipes';
const STORAGE_PANTRY = 'xcookies_pantry';
const STORAGE_OVERRIDES = 'xcookies_overrides';

const UNIT_LABELS = { MSp: 'Messerspitze', TL: 'Teelöffel', EL: 'Esslöffel' };
const CUP_GRAMS = new Map([
  ['mehl (type 405)', 125], ['mehl', 125], ['haferflocken', 90], ['kakaopulver', 85],
  ['puderzucker', 120], ['zucker (weiß)', 200], ['zucker weiss', 200], ['zucker weiß', 200],
  ['brauner zucker', 220], ['butter', 227], ['öl', 218], ['oil', 218], ['honey', 340],
]);

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

const uploaded = readJson(STORAGE_RECIPES, []);
let repositoryRecipes = [];
let quantities = {};
let hashtagEnabled = new Map();
let overrides = readJson(STORAGE_OVERRIDES, {});
let pantry = readJson(STORAGE_PANTRY, {});

const app = document.querySelector('#app');

function escapeHtml(value) {
  const node = document.createElement('div');
  node.textContent = value ?? '';
  return node.innerHTML;
}

function canonicalName(name) {
  if (typeof name !== 'string') return '';
  const n = name.trim();
  const lower = n.toLowerCase();
  if (/^butter|margarine/i.test(n)) return 'Butter/Margarine';
  if (/^(rohrrohrzucker|rohrohrzucker|rohrzucker)$/i.test(lower)) return 'Rohrzucker';
  if (/^(rum|wasser)$/i.test(lower)) return n === 'Rum' || n === 'Wasser' ? 'Rum/Wasser' : n;
  return n;
}

function unitKey(unit) {
  if (typeof unit !== 'string' || !unit.trim()) return '';
  const normalized = unit.trim();
  if (UNIT_LABELS[normalized]) return normalized;
  if (/^messerspitze$/i.test(normalized)) return 'MSp';
  return normalized.toLowerCase();
}

function displayUnit(unit) {
  return UNIT_LABELS[unit] || unit || '';
}

function normalizeCup(name, amount) {
  if (typeof name !== 'string') return null;
  const lower = name.toLowerCase();
  if (/^(öl|oil|wasser|milch|milk)$/i.test(lower)) return { amount: amount * 240, unit: 'ml', note: '1 cup = 240 ml' };
  if (/^honig|honey/i.test(lower)) return { amount: amount * 340, unit: 'g', note: '1 cup Honig = 340 g' };
  for (const [key, grams] of CUP_GRAMS) {
    if (lower.includes(key)) return { amount: amount * grams, unit: 'g', note: `1 cup ${key} = ${grams} g` };
  }
  return null;
}

function convertMetric(amount, unit) {
  const u = typeof unit === 'string' ? unit.toLowerCase() : '';
  if (u === 'kg') return { amount: amount * 1000, unit: 'g' };
  if (u === 'l') return { amount: amount * 1000, unit: 'ml' };
  return { amount, unit };
}

function formatAmount(amount) {
  return Number(amount.toFixed(3)).toLocaleString('de-DE');
}

function allRecipes() { return [...repositoryRecipes, ...uploaded]; }

function recipeKey(recipe) { return recipe.id || recipe.file || recipe.title; }

function loadHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.has('recipe')) return;
  params.get('recipes')?.split(',').forEach((part) => {
    const match = part.match(/^(.+):(\d+(?:\.\d+)?)$/);
    if (match) quantities[match[1]] = Number(match[2]);
  });
}

function saveHash() {
  if (new URLSearchParams(location.hash.slice(1)).has('recipe')) return;
  const entries = allRecipes()
    .filter((recipe) => quantities[recipeKey(recipe)] > 0)
    .map((recipe) => `${recipeKey(recipe)}:${quantities[recipeKey(recipe)]}`);
  history.replaceState(null, '', `${location.pathname}${location.search}${entries.length ? `#recipes=${entries.join(',')}` : ''}`);
}

function getSelection(recipe) { return quantities[recipeKey(recipe)] || 0; }

function shoppingItems() {
  const groups = new Map();
  for (const [recipeIndex, recipe] of allRecipes().entries()) {
    const recipeNumber = recipeIndex + 1;
    const multiplier = getSelection(recipe);
    if (!multiplier) continue;
    for (const section of recipe.sections || []) {
      if (hashtagEnabled.has(section.tag) && !hashtagEnabled.get(section.tag)) continue;
      for (const entry of section.entries || []) {
        let amount = entry.upperAmount ?? entry.amount;
        if (amount == null) continue;
        amount *= multiplier;
        let unit = unitKey(entry.unit || '');
        let note = '';
        let hasMsp = false;
        if (/^(msp|messerspitze)$/i.test(unit)) {
          amount *= 0.5;
          unit = 'TL';
          hasMsp = true;
          note = 'Messerspitze als 0,5 TL gerechnet';
        }
        if (/^(cup|cups|c)$/i.test(unit)) {
          const converted = normalizeCup(entry.name, amount);
          if (converted) { amount = converted.amount; unit = converted.unit; note = converted.note; }
          else unit = 'cup';
        }
        const metric = convertMetric(amount, unit);
        amount = metric.amount;
        unit = metric.unit || unit;
        const canonical = canonicalName(entry.name);
        const key = `${section.tag}::${canonical.toLowerCase()}::${unit.toLowerCase()}`;
        const existing = groups.get(key);
        if (existing) {
          existing.amount += amount;
          existing.hasMsp = existing.hasMsp || hasMsp;
          existing.names = [...new Set([...existing.names, entry.name])];
          existing.recipeNumbers.add(recipeNumber);
          if (note) existing.notes.add(note);
        } else {
          groups.set(key, { tag: section.tag, name: canonical, names: [entry.name], amount, unit, optional: entry.optional, hasMsp, recipeNumbers: new Set([recipeNumber]), notes: new Set(note ? [note] : []) });
        }
      }
    }
  }
  const items = [...groups.values()].map((item) => {
    if (item.hasMsp && item.unit === 'TL') item.amount = Math.ceil(item.amount);
    return item;
  });
  return items.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

function render() {
  const recipes = allRecipes();
  app.innerHTML = `
    <header><h1>xmas cookies times x</h1><p>Zutaten für Eure Weihnachtsbäckerei sammeln.</p></header>
    <main>
      <section>
        <div class="toolbar">
          <h2>Rezepte</h2>
          <div>
            <button id="import-button" type="button">Rezept hochladen</button>
            <button id="reset-button" type="button" class="secondary">Zurücksetzen</button>
          </div>
        </div>
        <div id="recipe-list" class="recipe-list"></div>
      </section>
      <section id="shopping"></section>
    </main>
    <footer class="app-version">xcookies_x v${escapeHtml(packageInfo.version)}</footer>
    <dialog id="import-dialog">
      <form method="dialog">
        <h2>Rezept hinzufügen</h2>
        <label>Datei: <input id="recipe-file" type="file" accept=".md,.markdown,text/markdown,text/plain"></label>
        <label>oder Markdown einfügen:<textarea id="recipe-text" rows="12" placeholder="# Mein Rezept&#10;&#10;#ingredients&#10;- Mehl: 250 g"></textarea></label>
        <div class="dialog-actions"><button value="cancel" class="secondary">Abbrechen</button><button id="save-recipe" value="default">Speichern</button></div>
      </form>
    </dialog>`;

  document.querySelector('#recipe-list').innerHTML = recipes.map((recipe, index) => `
    <article class="recipe-card">
      <h3>${index + 1}. ${recipe.file ? `<a href="${escapeHtml(`${import.meta.env.BASE_URL}#recipe=${encodeURIComponent(recipe.file)}`)}" target="_blank">${escapeHtml(recipe.title)}</a>` : escapeHtml(recipe.title)}</h3>
      ${recipe.warnings?.length ? `
        <details class="parser-warnings">
          <summary>${recipe.warnings.length} Parser-Hinweis(e)</summary>
          <ul>${recipe.warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul>
        </details>` : ''}
      <div class="stepper">
        <button data-step="-1" data-id="${escapeHtml(recipeKey(recipe))}" ${getSelection(recipe) <= 0 ? 'disabled' : ''}>−</button>
        <output class="batch-count level-${Math.min(getSelection(recipe), 4)}">${getSelection(recipe)} ×</output>
        <button data-step="1" data-id="${escapeHtml(recipeKey(recipe))}">+</button>
      </div>
      <div class="batch-progress level-${Math.min(getSelection(recipe), 4)}" role="progressbar" aria-label="${escapeHtml(recipe.title)}: ${getSelection(recipe)} ×" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${Math.min(getSelection(recipe), 4)}">
        <span></span><span></span><span></span><span></span>
      </div>
      <div class="batch-progress-label">${getSelection(recipe) === 0 ? 'nicht ausgewählt' : getSelection(recipe) === 1 ? '1 Portion' : getSelection(recipe) === 2 ? '2 Portionen' : getSelection(recipe) === 3 ? '3 Portionen' : `${getSelection(recipe)} × ausgewählt`}</div>
    </article>`).join('');

  document.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.id;
    quantities[id] = Math.max(0, (quantities[id] || 0) + Number(button.dataset.step));
    saveHash(); render();
  }));
  document.querySelector('#reset-button').addEventListener('click', () => {
    if (!confirm('Rezepte, Vorratsmarkierungen und Mengenkorrekturen zurücksetzen? Hochgeladene Rezepte bleiben gespeichert.')) return;
    quantities = {}; overrides = {}; pantry = {};
    localStorage.removeItem(STORAGE_OVERRIDES); localStorage.removeItem(STORAGE_PANTRY);
    saveHash(); render();
  });
  document.querySelector('#import-button').addEventListener('click', () => document.querySelector('#import-dialog').showModal());
  setupImportDialog();
  renderShopping();
}

function setupImportDialog() {
  const dialog = document.querySelector('#import-dialog');
  const fileInput = document.querySelector('#recipe-file');
  const text = document.querySelector('#recipe-text');
  fileInput.addEventListener('change', async () => {
    if (fileInput.files[0]) text.value = await fileInput.files[0].text();
  });
  document.querySelector('#save-recipe').addEventListener('click', (event) => {
    event.preventDefault();
    if (!text.value.trim()) return;
    const parsed = parseRecipe(text.value, 'Hochgeladenes Rezept');
    const id = `upload-${Date.now()}`;
    uploaded.push({ id, title: parsed.title, sections: parsed.sections, warnings: parsed.warnings });
    localStorage.setItem(STORAGE_RECIPES, JSON.stringify(uploaded));
    dialog.close();
    text.value = ''; render();
  });
}

function renderShopping() {
  const shopping = document.querySelector('#shopping');
  if (!allRecipes().some((recipe) => getSelection(recipe) > 0)) {
    shopping.innerHTML = '';
    return;
  }
  const items = shoppingItems();
  const tags = [...new Set(items.map((item) => item.tag))];
  tags.forEach((tag) => {
    if (!hashtagEnabled.has(tag)) hashtagEnabled.set(tag, true);
  });
  shopping.innerHTML = `
    <div class="toolbar"><h2>Einkaufsliste</h2><div><button id="copy-button" type="button">Kopieren</button><button id="print-button" type="button" class="secondary">Drucken</button></div></div>
    ${tags.length ? tags.map((tag) => `
      <div class="tag-filter"><label><input type="checkbox" data-tag="${escapeHtml(tag)}" ${hashtagEnabled.get(tag) ? 'checked' : ''}> #${escapeHtml(tag)} anzeigen</label></div>
    `).join('') : ''}
    ${tags.map((tag) => {
      if (!hashtagEnabled.get(tag)) return '';
      const sectionItems = items.filter((item) => item.tag === tag);
      return `<section class="shopping-tag"><h3>#${escapeHtml(tag)}</h3>${sectionItems.length ? sectionItems.map((item) => {
        const key = `${tag}::${item.name}::${item.unit}`;
        const override = overrides[key];
        const amount = override ?? item.amount;
        const checkKey = `${tag}:${item.name}:${item.unit}`;
        const recipeNumbers = [...item.recipeNumbers].sort((a, b) => a - b).join(', ');
        return `<label class="shopping-row ${pantry[checkKey] ? 'checked' : ''}">
          <input type="checkbox" data-pantry="${escapeHtml(checkKey)}" ${pantry[checkKey] ? 'checked' : ''}>
          <span>${escapeHtml(item.name)}${item.names.length > 1 ? ` <small>(aus: ${item.names.map(escapeHtml).join(', ')})</small>` : ''}${item.optional ? ' <em>optional</em>' : ''} <small class="recipe-origin">[Rezepte: ${escapeHtml(recipeNumbers)}]</small></span>
          <span class="amount"><input type="number" min="0" step="any" data-override="${escapeHtml(key)}" value="${amount}" aria-label="Menge für ${escapeHtml(item.name)}"> ${escapeHtml(displayUnit(item.unit))}</span>
          ${item.notes.size ? `<small class="note">${[...item.notes].map(escapeHtml).join('; ')}</small>` : ''}
        </label>`;
      }).join('') : '<p>Keine Mengen ausgewählt.</p>'}</section>`;
    }).join('')}`;

  shopping.querySelectorAll('[data-tag]').forEach((input) => input.addEventListener('change', () => {
    hashtagEnabled.set(input.dataset.tag, input.checked); renderShopping();
  }));
  shopping.querySelectorAll('[data-pantry]').forEach((input) => input.addEventListener('change', () => {
    pantry[input.dataset.pantry] = input.checked;
    localStorage.setItem(STORAGE_PANTRY, JSON.stringify(pantry)); renderShopping();
  }));
  shopping.querySelectorAll('[data-override]').forEach((input) => input.addEventListener('change', () => {
    overrides[input.dataset.override] = Number(input.value);
    localStorage.setItem(STORAGE_OVERRIDES, JSON.stringify(overrides));
  }));
  document.querySelector('#copy-button').addEventListener('click', copyShopping);
  document.querySelector('#print-button').addEventListener('click', printShopping);
}

function formatShoppingText() {
  const lines = ['Ausgewählte Rezepte'];
  allRecipes()
    .map((recipe, index) => ({ recipe, number: index + 1 }))
    .filter(({ recipe }) => getSelection(recipe) > 0)
    .sort((a, b) => a.number - b.number)
    .forEach(({ recipe, number }) => {
      lines.push(`${number}. ${recipe.title} (${getSelection(recipe)} ×)`);
    });

  const tags = [];
  for (const item of shoppingItems()) {
    if (!hashtagEnabled.get(item.tag)) continue;
    if (!tags.includes(item.tag)) tags.push(item.tag);
  }
  for (const tag of tags) {
    lines.push('', `#${tag}`);
    for (const item of shoppingItems()) {
      if (item.tag !== tag || !hashtagEnabled.get(item.tag)) continue;
      const key = `${item.tag}::${item.name}::${item.unit}`;
      const recipeNumbers = [...item.recipeNumbers].sort((a, b) => a - b).join(', ');
      lines.push(`- ${item.name}: ${formatAmount(overrides[key] ?? item.amount)} ${displayUnit(item.unit)} [Rezepte: ${recipeNumbers}]${item.optional ? ' (optional)' : ''}`);
    }
  }
  return lines.join('\n');
}

function copyShopping() {
  navigator.clipboard?.writeText(formatShoppingText());
}

function printShopping() {
  let printContent = document.querySelector('#print-content');
  if (!printContent) {
    printContent = document.createElement('div');
    printContent.id = 'print-content';
    printContent.className = 'print-content';
    document.body.appendChild(printContent);
  }
  const selectedRecipes = allRecipes()
    .map((recipe, index) => ({ recipe, number: index + 1 }))
    .filter(({ recipe }) => getSelection(recipe) > 0)
    .sort((a, b) => a.number - b.number);
  const tags = [];
  for (const item of shoppingItems()) {
    if (hashtagEnabled.get(item.tag) && !tags.includes(item.tag)) tags.push(item.tag);
  }
  printContent.innerHTML = `
    <h1>Einkaufsliste</h1>
    <section class="print-recipes">
      <h2>Ausgewählte Rezepte</h2>
      ${selectedRecipes.map(({ recipe, number }) => `<div>${number}. ${escapeHtml(recipe.title)} <span>(${getSelection(recipe)} ×)</span></div>`).join('')}
    </section>
    ${tags.map((tag) => `
      <section class="print-category">
        <h2>#${escapeHtml(tag)}</h2>
        ${shoppingItems().filter((item) => item.tag === tag && hashtagEnabled.get(item.tag)).map((item) => {
          const key = `${item.tag}::${item.name}::${item.unit}`;
          const amount = overrides[key] ?? item.amount;
          const parts = item.name.split(',');
          const mainName = parts.shift()?.trim() || item.name;
          const specifier = parts.join(',').trim();
          const recipeNumbers = [...item.recipeNumbers].sort((a, b) => a - b).join(', ');
          return `<div class="print-item">
            <span class="print-name">${escapeHtml(mainName)}${specifier ? ` <span class="print-specifier">${escapeHtml(specifier)}</span>` : ''}</span>
            <span class="print-amount">${escapeHtml(formatAmount(amount))} ${escapeHtml(displayUnit(item.unit))}</span>
            <span class="print-source">Rezepte: ${escapeHtml(recipeNumbers)}${item.optional ? ' · optional' : ''}</span>
          </div>`;
        }).join('')}
      </section>`).join('')}`;
  window.print();
}

function renderMarkdown(markdown) {
  const lines = markdown.replace(/\r/g, '').split('\n');
  let html = '';
  let list = null;
  const closeList = () => {
    if (list) { html += `</${list}>`; list = null; }
  };
  for (const line of lines) {
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html += `<h${level}>${escapeHtml(heading[2])}</h${level}>`;
      continue;
    }
    const item = line.match(/^(\s*)[-*]\s+(.*)$/);
    if (item) {
      if (list !== 'ul') { closeList(); html += '<ul>'; list = 'ul'; }
      const checkbox = item[2].match(/^\[([ xX])\]\s*(.*)$/);
      if (checkbox) {
        html += `<li><label><input type="checkbox" ${checkbox[1].toLowerCase() === 'x' ? 'checked' : ''} disabled> ${escapeHtml(checkbox[2])}</label></li>`;
      } else {
        html += `<li>${escapeHtml(item[2])}</li>`;
      }
      continue;
    }
    const ordered = line.match(/^(\s*)\d+\.\s+(.*)$/);
    if (ordered) {
      if (list !== 'ol') { closeList(); html += '<ol>'; list = 'ol'; }
      html += `<li>${escapeHtml(ordered[2])}</li>`;
      continue;
    }
    closeList();
    if (!line.trim()) continue;
    html += `<p>${escapeHtml(line)}</p>`;
  }
  closeList();
  return html;
}

async function renderRecipePage(file) {
  app.innerHTML = '<header><h1>Rezept wird geladen…</h1></header>';
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}recipes/${encodeURIComponent(file)}`);
    if (!response.ok) throw new Error(`Rezept konnte nicht geladen werden (${response.status}).`);
    const markdown = await response.text();
    app.innerHTML = `<header><h1>Rezept</h1><p><button id="close-recipe-tab" type="button" class="secondary">Tab schließen</button></p></header><main class="recipe-page">${renderMarkdown(markdown)}</main>`;
    document.querySelector('#close-recipe-tab').addEventListener('click', closeRecipeTab);
  } catch (error) {
    app.innerHTML = `<header><h1>Rezept</h1></header><main><p role="alert">${escapeHtml(error.message)}</p><p><button id="close-recipe-tab" type="button" class="secondary">Tab schließen</button></p></main>`;
    document.querySelector('#close-recipe-tab').addEventListener('click', closeRecipeTab);
  }
}

function closeRecipeTab() {
  window.close();
  if (!window.closed) {
    if (window.opener && !window.opener.closed) {
      window.opener.focus();
    } else {
      location.replace(import.meta.env.BASE_URL);
    }
  }
}

fetch(`${import.meta.env.BASE_URL}recipes.json`)
  .then(async (response) => {
    if (!response.ok) throw new Error(`Rezepte konnten nicht geladen werden (${response.status}).`);
    return response.json();
  })
  .then((recipes) => {
    repositoryRecipes = recipes;
    const recipeFile = new URLSearchParams(location.hash.slice(1)).get('recipe');
    if (recipeFile) {
      renderRecipePage(recipeFile);
      return;
    }
    loadHash();
    render();
  })
  .catch((error) => {
    repositoryRecipes = [];
    const recipeFile = new URLSearchParams(location.hash.slice(1)).get('recipe');
    if (recipeFile) { renderRecipePage(recipeFile); return; }
    loadHash();
    render();
    document.querySelector('#shopping').innerHTML = `<p role="alert">${escapeHtml(error.message)}</p>`;
  });
