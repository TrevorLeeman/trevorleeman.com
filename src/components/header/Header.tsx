import Link from 'next/link';
import Navigation from './Navigation';
import ThemeToggle from '../theme/ThemeToggle';

const Header = () => (
  <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
    <div className="container-page flex h-16 items-center justify-between gap-2 sm:gap-4">
      <Link
        href="/#top"
        className="flex items-center gap-2 font-mono text-xs text-ink transition-colors hover:text-accent xs:gap-2.5 xs:text-sm"
      >
        {/* The mark from public/icon.svg. */}
        <svg aria-hidden="true" viewBox="4 6 24 20" className="h-3.5 w-auto shrink-0">
          <path fill="currentColor" d="M4 6h17v5h-6v15h-5V11H4z" />
          <path className="sc-heartbeat fill-signal" d="M17 21.7h11V26H17z" />
        </svg>
        trevor.leeman
      </Link>
      <div className="flex items-center gap-1 sm:gap-3">
        <Navigation />
        <ThemeToggle />
      </div>
    </div>
  </header>
);

export default Header;
