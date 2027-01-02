import type { ReactElement, ReactNode } from 'react';
import type { NextPage } from 'next';
import type { AppProps } from 'next/app';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import '../styles/globals.css';
import { ThemeProvider } from 'next-themes';
import { useVisitCounts } from '../lib/visits';

const sans = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

const display = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-display',
});

/* Next would stand in with a resized Arial, whose capitals are a third wider. Any fixed-width
   font has letters as wide as these, so the menu and the labels stay put when they arrive. */
const mono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'Menlo', 'Consolas', 'monospace'],
  variable: '--font-mono',
});

type NextPageWithLayout = NextPage & {
  getLayout?: (page: ReactElement) => ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

const NextApp = ({ Component, pageProps }: AppPropsWithLayout) => {
  // Use the layout defined at the page level, if available
  const getLayout = Component.getLayout ?? (page => page);
  useVisitCounts();

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
      <div id="app-root" className={`${sans.variable} ${display.variable} ${mono.variable} bg-canvas font-sans`}>
        {getLayout(<Component {...pageProps} />)}
      </div>
    </ThemeProvider>
  );
};

export default NextApp;
