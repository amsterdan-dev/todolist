export function trimNormalized(value: string): string {
  return value.trim();
}

export function countCodePoints(value: string): number {
  return Array.from(value).length;
}
