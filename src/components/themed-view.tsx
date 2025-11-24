import { View, type ViewProps } from 'react-native';
import { useThemeColor } from '../hooks/use-theme-color';

export type ThemedViewProps = ViewProps & {
  lightColor?: string;
  darkColor?: string;
};

export function ThemedView({ style, lightColor, darkColor, ...rest }: ThemedViewProps) {
  // Obtém a cor de fundo baseada no tema (que forçamos para ser 'dark' em use-color-scheme)
  // Isso garante que o fundo #0A0F1E seja aplicado por padrão
  const backgroundColor = useThemeColor({ light: lightColor, dark: darkColor }, 'background');

  return <View style={[{ backgroundColor }, style]} {...rest} />;
}