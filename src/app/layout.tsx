import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { headers } from "next/headers";
import { AuthProvider } from "@/context/AuthContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// viewportFit cover: lets the layout use the iPhone safe areas (notch, home indicator)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Android: the on-screen keyboard shrinks the page, so the message box stays above it
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Ask Leo",
  description:
    "Fast, simple, and elegant AI chat, code artifacts, and multimodal creation studio.",
  icons: {
    icon: "/favicon.png",
    apple: "/logo.png",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The Content-Security-Policy nonce of this request (src/proxy.ts). Reading it renders every page
  // per request, which a nonce needs, and lets the inline theme script below run
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const stored = localStorage.getItem('theme');
                const dark = stored === 'dark' || (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches);
                if (dark) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="h-full w-full bg-white dark:bg-[#18181b] text-zinc-900 dark:text-zinc-100 overflow-hidden transition-colors duration-150">
        {/* Here rather than in a page, so moving between pages (chat ⇄ admin) keeps the session */}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

