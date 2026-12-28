/** Category selection is exact; a keyword can further narrow that category. */
export function articleSearchFilter(keyword: string, category: string) {
  const rx = new RegExp(keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  return {
    ...(category ? { 'category.name': category } : {}),
    ...(keyword ? { $or: [{ title: rx }, { tags: rx }, { 'category.name': rx }] } : {}),
  }
}
