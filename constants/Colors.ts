/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * * A identidade visual da Nine Half é baseada no modo Dark Premium.
 * As cores abaixo garantem que componentes baseados em tema (ThemedView, ThemedText)
 * sigam a paleta correta da marca.
 */

const tintColorLight = '#0a7ea4';
const tintColorDark = '#F59E0B'; // Nine Half Orange/Gold

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#0A0F1E', // Nine Half Dark Premium Background
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};