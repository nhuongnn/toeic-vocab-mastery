import type { Metadata, Viewport } from 'next';
import React, { Suspense } from 'react';
import './globals.css';
import { Mail } from 'lucide-react';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProgressProvider } from '@/contexts/ProgressContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { ChatProvider } from '@/contexts/ChatContext';
import { Navbar } from '@/components/shared/Navbar';
import { AuthModal } from '@/components/shared/AuthModal';
import { AccountLinkBanner } from '@/components/shared/AccountLinkBanner';
import { SelectionTranslator } from '@/components/shared/SelectionTranslator';
import { CustomVocabModal } from '@/components/custom-vocab/CustomVocabModal';
import { PwaProvider } from '@/components/pwa/PwaProvider';
import { OnboardingTour } from '@/components/onboarding/OnboardingTour';
import { ChatBotWidget } from '@/components/chat/ChatBotWidget';
import { ChatBubble } from '@/components/chat-bubble/ChatBubble';

export const metadata: Metadata = {
  title: 'TOEIC Deep Mastery • Immersive Native Vocabulary',
  description:
    'Master high-yield TOEIC English vocabulary through etymology, spatial perception, native mindset, and spaced repetition without word-by-word Vietnamese translation.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TOEIC Mastery',
  },
};

export const viewport: Viewport = {
  themeColor: '#f4f6f9',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className="h-full light antialiased"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = 'light';
                  var explicit = localStorage.getItem('toeic_theme');
                  if (explicit === 'light' || explicit === 'dark' || explicit === 'system') {
                    theme = explicit;
                  } else {
                    var raw = localStorage.getItem('toeic_vocab_mastery_v1');
                    if (raw) {
                      var p = JSON.parse(raw);
                      if (p && p.preferences && p.preferences.theme === 'light') {
                        theme = 'light';
                      } else if (p && p.preferences && p.preferences.theme === 'dark') {
                        theme = 'dark';
                      }
                    }
                  }

                  var isDark = false;
                  if (theme === 'dark') {
                    isDark = true;
                  } else if (theme === 'system') {
                    isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  } else {
                    isDark = false;
                  }

                  var root = document.documentElement;
                  if (isDark) {
                    root.classList.add('dark');
                    root.classList.remove('light');
                    root.setAttribute('data-theme', 'dark');
                    root.style.colorScheme = 'dark';
                  } else {
                    root.classList.remove('dark');
                    root.classList.add('light');
                    root.setAttribute('data-theme', 'light');
                    root.style.colorScheme = 'light';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white pb-16 md:pb-0">
        <AuthProvider>
          <ProgressProvider>
            <ThemeProvider>
              <OnboardingProvider>
                <PwaProvider>
                  <ChatProvider>
                    <Suspense fallback={<header className="h-16 w-full border-b border-slate-800/80 bg-slate-950/80" />}>
                      <Navbar />
                    </Suspense>
                    <AccountLinkBanner />
                    <AuthModal />
                    <SelectionTranslator />
                    <CustomVocabModal />
                    <OnboardingTour />
                    <main className="flex-1">{children}</main>
                    <ChatBotWidget />
                    <ChatBubble />
                    <footer className="border-t border-slate-900 bg-slate-950 py-8 text-center text-xs text-slate-500">
                      <div className="max-w-7xl mx-auto px-4 space-y-3">
                        <p>
                          TOEIC Deep Learning Platform • Native Immersion Methodology • Designed for daily workplace fluency.
                        </p>
                        <div className="flex items-center justify-center gap-2 text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Email liên hệ:</span>
                          </span>
                          <a
                            href="mailto:nhuong2n@gmail.com"
                            className="text-indigo-400 hover:text-indigo-300 hover:underline font-medium transition-colors"
                          >
                            nhuong2n@gmail.com
                          </a>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Audio synthesized via Web Speech API & Dictionary API • Images powered by Unsplash
                        </p>
                      </div>
                    </footer>
                  </ChatProvider>
                </PwaProvider>
              </OnboardingProvider>
            </ThemeProvider>
          </ProgressProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
