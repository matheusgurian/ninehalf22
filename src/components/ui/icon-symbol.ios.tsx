import { useThemeColor } from '@/hooks/use-theme-color';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolWeight } from 'expo-symbols';
import React from 'react';
import { OpaqueColorValue, StyleProp, ViewStyle } from 'react-native';

// Mapeamento para garantir que se usarmos nomes do SF Symbols, eles tenham fallback
// Mas principalmente, vamos permitir o uso direto do Ionicons para consistência com o Android
const MAPPING = {
  'house.fill': 'home',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-forward',
} as Partial<
  Record<
    import('expo-symbols').SymbolViewProps['name'],
    React.ComponentProps<typeof Ionicons>['name']
  >
>;

export type IconSymbolName = keyof typeof MAPPING;

/**
 * Componente de ícone otimizado para iOS.
 * * NOTA: Para manter a consistência visual da Nine Half (que usa Ionicons extensivamente),
 * estamos priorizando a renderização do Ionicons mesmo no iOS, utilizando o SF Symbol
 * apenas se necessário ou para ícones de sistema específicos.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
}: {
  name: IconSymbolName;
  size?: number;
  color?: string | OpaqueColorValue;
  style?: StyleProp<ViewStyle>;
  weight?: SymbolWeight;
}) {
  // Define a cor padrão baseada no tema Dark Premium se não fornecida
  const themeColor = useThemeColor({}, 'text');
  const iconColor = color ?? themeColor;

  // Verifica se existe um mapeamento para Ionicons
  if (MAPPING[name]) {
    return (
      <Ionicons
        color={iconColor}
        size={size}
        name={MAPPING[name]}
        style={style}
      />
    );
  }

  // Fallback: Tenta usar Ionicons diretamente se o nome coincidir (comum no nosso projeto)
  // Isso previne que ícones como 'cube-outline' quebrem se passados para SF Symbols
  return (
    <Ionicons
      color={iconColor}
      size={size}
      name={name as any} // Cast para permitir nomes do Ionicons passados diretamente
      style={style}
    />
  );
}