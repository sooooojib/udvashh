import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Geist, JetBrains_Mono, Anek_Bangla, Noto_Serif_Bengali } from "next/font/google";
import { Header } from "@/components/header";
import { ThemeProvider } from "@/components/theme-provider";
import { TopProgressBar } from "@/components/top-progress-bar";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const anekBangla = Anek_Bangla({
  variable: "--font-bengali",
  subsets: ["bengali", "latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

// Bangla reading text (questions, answers, titles). Anek Bangla above is only for the logo.
const notoSerifBengali = Noto_Serif_Bengali({
  variable: "--font-bangla-text",
  subsets: ["bengali"],
  display: "swap",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "অবনতি",
  description: "Modern learning platform with Supabase authentication and YouTube playlist progress tracking",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",          // iOS notch / safe-area support
  userScalable: false,            // prevents zoom on form-field tap
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f6f5" },
    { media: "(prefers-color-scheme: dark)",  color: "#0a0f12" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="bn"
      suppressHydrationWarning
      className={`${jakarta.variable} ${geistSans.variable} ${jetbrainsMono.variable} ${anekBangla.variable} ${notoSerifBengali.variable} h-full antialiased`}
    >
      <head>
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://s.ytimg.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
        <link rel="dns-prefetch" href="https://s.ytimg.com" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground transition-colors duration-200 overflow-x-hidden">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange={false}
        >
          <TopProgressBar />
          <Header />
          <div className="flex-1 flex flex-col min-h-[calc(100dvh-4rem)] w-full">{children}</div>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}

