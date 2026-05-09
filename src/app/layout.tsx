import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevTrack",
  description: "Calm, fast task tracker for small dev teams.",
};

// Inline pre-paint script. Two jobs, in order:
//   1. Resolve theme: explicit 'light'/'dark' wins; otherwise follow system.
//      'system' (or null/missing) tracks `prefers-color-scheme: dark`.
//   2. Apply reduce-motion override if user opted in.
// Runs before paint to avoid theme flash on first frame.
//
// `/` redirect is handled by `src/app/page.tsx` (server) so it can resolve
// the user's default project from the DB rather than localStorage.
const initScript = `
(function () {
  try {
    var t = localStorage.getItem('devtrack-theme');
    var resolve;
    if (t === 'light') resolve = 'light';
    else if (t === 'dark') resolve = 'dark';
    else resolve = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    if (resolve === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');

    if (localStorage.getItem('devtrack-reduce-motion') === 'true') {
      document.documentElement.setAttribute('data-reduce-motion', 'true');
    }
  } catch (e) {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark');
      }
    } catch (_) {}
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: initScript }} />
      </head>
      <body
        className="min-h-screen bg-bg font-sans text-text antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
