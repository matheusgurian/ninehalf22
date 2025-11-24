/**
 * Use Theme Color Hook
 * Abstrai a lógica de seleção de cores baseada no tema atual.
 * Conectado ao nosso useColorScheme personalizado que força o modo 'dark'
 * para manter a identidade visual Nine Half.
 */

import { Colors } from '../constants/Colors';
import { useColorScheme } from './use-color-scheme';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark
) {
  // Obtém o tema atual (que será sempre 'dark' devido à nossa customização)
  const theme = useColorScheme() ?? 'dark';
  
  // Permite sobrescrever a cor via props se necessário
  const colorFromProps = props[theme];

  if (colorFromProps) {
    return colorFromProps;
  } else {
    return Colors[theme][colorName];
  }
}