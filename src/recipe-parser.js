export function parseAmount(text) {
  const normalized = text.trim().replace(',', '.');
  const range = normalized.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|bis)\s*(\d+(?:\.\d+)?)\s*(.*)$/i);
  if (range) return { amount: Number(range[2]), lowerAmount: Number(range[1]), upperAmount: Number(range[2]), unit: range[3].trim(), isRange: true };
  const simple = normalized.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (simple) return { amount: Number(simple[1]), unit: simple[2].trim(), isRange: false };
  return null;
}

export function parseRecipe(markdown, fallbackTitle = 'Unbenanntes Rezept') {
  const lines = markdown.replace(/\r/g, '').split('\n');
  let title = fallbackTitle
    .replace(/\.(md|markdown)$/i, '')
    .replace(/_/g, ' ')
    .trim();
  const frontmatterTitle = markdown.match(/^---[\s\S]*?^title:\s*[\"']?(.+?)[\"']?\s*$[\s\S]*?^---$/mi);
  if (frontmatterTitle) title = frontmatterTitle[1].trim();

  const reservedHeadings = /^(zeiten|notizen|zutaten|zubereitung|sonstiges|verzierung|füllung|teig|dekoration|tools?|utilities?)\b/i;
  const firstHeading = lines.map((line) => line.match(/^#\s+(.+)$/)?.[1]?.trim()).find(Boolean);
  if (!frontmatterTitle && firstHeading && !reservedHeadings.test(firstHeading) &&
    !/^#(?:ingredients|tools|decoration|utilities)\b/i.test(`# ${firstHeading}`)) {
    title = firstHeading;
  }

  const sections = [];
  let current = null;
  let warnings = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hashtag = line.trim().match(/^#([\w-]+)\s*$/);
    if (hashtag) {
      current = { tag: hashtag[1].toLowerCase(), entries: [] };
      sections.push(current);
      continue;
    }
    if (!current) continue;
    const item = line.match(/^(\s*)[-*]\s+(?:\[[ xX]\]\s*)?(.*)$/);
    if (!item) continue;
    const indent = item[1].length;
    if (indent > 0) continue;
    const text = item[2].trim();
    if (!text || /^Alternativ:/i.test(text)) continue;
    const colon = text.indexOf(':');
    if (colon < 1) {
      if (/nach\s+belieben|optional/i.test(text)) continue;
      warnings.push(`Nicht erkannt: ${text}`);
      continue;
    }
    const name = text.slice(0, colon).trim();
    const value = text.slice(colon + 1).trim();
    const optional = /nach\s+belieben|optional/i.test(value);
    const amountText = value.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const amount = parseAmount(amountText);
    if (!amount) {
      warnings.push(`Menge nicht erkannt: ${name}: ${value}`);
      sections[sections.length - 1].entries.push({ name, raw: value, amount: null, unit: null, optional });
      continue;
    }
    sections[sections.length - 1].entries.push({
      name,
      raw: value,
      amount: amount.amount,
      lowerAmount: amount.lowerAmount ?? amount.amount,
      upperAmount: amount.upperAmount ?? amount.amount,
      unit: amount.unit,
      isRange: amount.isRange,
      optional,
    });
  }
  return { title, sections, warnings };
}
