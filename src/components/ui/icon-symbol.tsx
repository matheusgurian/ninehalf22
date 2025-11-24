// This file is a fallback for using Ionicons on Android and web.

import { useThemeColor } from '@/hooks/use-theme-color';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SymbolWeight } from 'expo-symbols';
import React from 'react';
import { OpaqueColorValue, StyleProp, ViewStyle } from 'react-native';

// Add your SFSymbol to Ionicons mappings here.
const MAPPING = {
  // See Ionicons here: https://icons.expo.fyi
  // See SF Symbols in the SF Symbols app on Mac.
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
 * An icon component that uses Ionicons on Android and web.
 * This ensures a consistent look across platforms, matching the iOS implementation.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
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

  // Verifica se existe um mapeamento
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

  // Fallback: Tenta usar o nome diretamente como um Ionicon
  // Isso permite usar 'cube-outline', 'footsteps', etc. diretamente
  return (
    <Ionicons
      color={iconColor}
      size={size}
      name={name as any}
      style={style}
    />
  );
}