export function moveItemByDelta<T extends { id: string }>(
  items: T[],
  id: string,
  delta: -1 | 1,
): T[] | null {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) {
    return null;
  }
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= items.length) {
    return null;
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  if (!moved) {
    return null;
  }
  next.splice(targetIndex, 0, moved);
  return next;
}

export function hasOrderChanged<T extends { id: string }>(previous: T[], next: T[]): boolean {
  if (previous.length !== next.length) {
    return true;
  }
  return previous.some((item, index) => item.id !== next[index]?.id);
}

export function buildReorderAnnouncement(title: string, index: number, total: number): string {
  return `${title} movido para a posição ${index + 1} de ${total}.`;
}
