import { Ionicons } from '@expo/vector-icons';
import { PropsWithChildren, useState } from 'react';
import { StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';

// Correção dos caminhos de importação:
import { ThemedText } from '../themed-text'; // Sai de 'ui' para 'components'
import { ThemedView } from '../themed-view'; // Sai de 'ui' para 'components'
import { Colors } from '../../../constants/Colors'; // Sai de 'ui' -> 'components' -> 'src' -> Raiz -> 'constants'

export function Collapsible({ children, title }: PropsWithChildren & { title: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const theme = useColorScheme() ?? 'light';

  return (
    <ThemedView>
      <TouchableOpacity
        style={styles.heading}
        onPress={() => setIsOpen((value) => !value)}
        activeOpacity={0.7}
      >
        <Ionicons
          name={isOpen ? 'chevron-down' : 'chevron-forward-outline'}
          size={18}
          color={isOpen ? Colors[theme].tint : Colors[theme].icon}
        />
        <ThemedText type="defaultSemiBold">{title}</ThemedText>
      </TouchableOpacity>
      {isOpen && <ThemedView style={styles.content}>{children}</ThemedView>}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  content: {
    marginTop: 6,
    marginLeft: 24,
  },
});