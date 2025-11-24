import { Link } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { type ComponentProps } from 'react';
import { Platform } from 'react-native';

type Props = Omit<ComponentProps<typeof Link>, 'href'> & { href: string };

export function ExternalLink({ href, ...rest }: Props) {
  return (
    <Link
      target="_blank"
      {...rest}
      href={href}
      onPress={async (event) => {
        if (Platform.OS !== 'web') {
          // Impede o comportamento padrão do Link para usar o WebBrowser nativo
          event.preventDefault();
          // Abre o link no navegador interno do sistema com a identidade da Nine Half
          await openBrowserAsync(href, {
            presentationStyle: 'pageSheet',
            toolbarColor: '#0A0F1E', // Fundo Dark Premium
            controlsColor: '#F59E0B', // Acento Gold/Laranja
            secondaryToolbarColor: '#1E293B', // Tom secundário
          });
        }
      }}
    />
  );
}