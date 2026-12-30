export function formatGreeting(productName: string): string {
  const normalized = productName.trim();
  if (normalized.length === 0) {
    return 'Bem-vindo!';
  }
  return `Bem-vindo ao ${normalized}`;
}
