/**
 * Use Color Scheme Hook
 * * A identidade visual da Nine Half é estritamente "Dark Premium".
 * Este hook sobrescreve a preferência do sistema para garantir que
 * todos os componentes temáticos renderizem sempre no modo escuro.
 */

export function useColorScheme() {
  return 'dark' as const;
}