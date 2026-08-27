/**
 * Janela de páginas em torno da atual, sempre com a primeira e a última
 * visíveis e reticências onde há salto. Devolve `null` para as reticências para
 * que a renderização não tente transformá-las em botão.
 */
export function pageWindow(currentPage: number, totalPages: number): Array<number | null> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);

  const pages = new Set<number>([1, totalPages, currentPage]);
  if (currentPage - 1 > 1) pages.add(currentPage - 1);
  if (currentPage + 1 < totalPages) pages.add(currentPage + 1);
  if (currentPage <= 3) pages.add(2).add(3).add(4);
  if (currentPage >= totalPages - 2) pages.add(totalPages - 1).add(totalPages - 2).add(totalPages - 3);

  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);

  const result: Array<number | null> = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous > 1) result.push(null);
    result.push(page);
    previous = page;
  }
  return result;
}
