export function normalizeCatalogAliases(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const aliases: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    const alias = item.trim().replace(/\s+/g, " ");
    if (!alias) continue;

    const key = alias
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("pt-BR");
    if (seen.has(key)) continue;

    seen.add(key);
    aliases.push(alias);
  }

  return aliases;
}
