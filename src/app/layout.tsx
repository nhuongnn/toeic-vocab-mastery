import type { Metadata, Viewport } from 'next';
import React, { Suspense } from 'react';
import './globals.css';
import { Mail } from 'lucide-react';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProgressProvider } from '@/contexts/ProgressContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { ChatProvider } from '@/contexts/ChatContext';
import { FocusTimerProvider } from '@/contexts/FocusTimerContext';
import { Navbar } from '@/components/shared/Navbar';
import { FocusTimerWidget } from '@/components/focus-timer/FocusTimerWidget';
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
                  var parsedProgress = null;
                  if (explicit === 'light' || explicit === 'dark' || explicit === 'system' || explicit === 'schedule') {
                    theme = explicit;
                  } else {
                    var raw = localStorage.getItem('toeic_vocab_mastery_v1');
                    if (raw) {
                      parsedProgress = JSON.parse(raw);
                      var pTheme = parsedProgress && parsedProgress.preferences && parsedProgress.preferences.theme;
                      if (pTheme === 'light' || pTheme === 'dark' || pTheme === 'system' || pTheme === 'schedule') {
                        theme = pTheme;
                      }
                    }
                  }

                  var isDark = false;
                  if (theme === 'dark') {
                    isDark = true;
                  } else if (theme === 'system') {
                    isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  } else if (theme === 'schedule') {
                    var sched = null;
                    var rawSched = localStorage.getItem('toeic_theme_schedule');
                    if (rawSched) {
                      sched = JSON.parse(rawSched);
                    } else {
                      if (!parsedProgress) {
                        var rawP = localStorage.getItem('toeic_vocab_mastery_v1');
                        if (rawP) parsedProgress = JSON.parse(rawP);
                      }
                      sched = parsedProgress && parsedProgress.preferences && parsedProgress.preferences.themeSchedule;
                    }
                    var lightStr = (sched && typeof sched.lightStartTime === 'string') ? sched.lightStartTime : '06:00';
                    var darkStr = (sched && typeof sched.darkStartTime === 'string') ? sched.darkStartTime : '18:00';
                    var lm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(lightStr);
                    var dm = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(darkStr);
                    var lMin = lm ? (parseInt(lm[1], 10) * 60 + parseInt(lm[2], 10)) : 360;
                    var dMin = dm ? (parseInt(dm[1], 10) * 60 + parseInt(dm[2], 10)) : 1080;
                    var now = new Date();
                    var nowMin = now.getHours() * 60 + now.getMinutes();
                    if (lMin < dMin) {
                      isDark = !(nowMin >= lMin && nowMin < dMin);
                    } else if (lMin > dMin) {
                      isDark = !(nowMin >= lMin || nowMin < dMin);
                    } else {
                      isDark = false;
                    }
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
                    <FocusTimerProvider>
                      <Suspense fallback={<header className="h-16 w-full border-b border-slate-800/80 bg-slate-950/80" />}>
                        <Navbar />
                      </Suspense>
                      <AccountLinkBanner />
                      <AuthModal />
                      <SelectionTranslator />
                      <CustomVocabModal />
                      <OnboardingTour />
                      <FocusTimerWidget />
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
                    </FocusTimerProvider>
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
