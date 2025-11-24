/**
 * Use Color Scheme Hook (Web Version)
 * * A identidade visual da Nine Half é estritamente "Dark Premium".
 * Este hook sobrescreve a preferência do navegador para garantir que
 * o app renderize sempre no modo escuro, mesmo na Web.
 */

export function useColorScheme() {
  return 'dark' as const;
}