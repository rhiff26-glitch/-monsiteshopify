import 'react';

// Autorise les variables CSS (--metal, --gem…) dans l'attribut style.
declare module 'react' {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
