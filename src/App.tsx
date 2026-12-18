/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import { ShoppingBag, X } from 'lucide-react';
import { fetchPublicSiteContent } from './firebase';
import type { BandContent, EventItem, MerchItem, VideoItem } from './types';
import { getYouTubeEmbedUrl } from './youtube';

const LOGO_RED = '#DD2B2B';
const INTRO_YELLOW = '#F2B705';
const INTRO_BLUE = '#1E4FD6';

type MusicPlatform =
  | 'spotify'
  | 'youtube-music'
  | 'soundcloud'
  | 'tidal'
  | 'apple'
  | 'deezer';

const BAND_NAME = 'Juliana Quédate Otro Día';

const QUICK_ICONS: Array<{
  id: 'instagram' | 'youtube';
  name: string;
  url: string;
}> = [
  {
    id: 'instagram',
    name: 'Instagram',
    url: 'https://www.instagram.com/julianaquedateotrodia',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    url: 'https://www.youtube.com/@julianaquedateotrodia',
  },
];

const MUSIC_LINKS: Array<{
  id: string;
  label: string;
  url: string;
  platform: MusicPlatform;
}> = [
  {
    id: 'spotify',
    label: 'Spotify',
    url: 'https://open.spotify.com/artist/2m6iAL3gp5mysPREyfZTrR',
    platform: 'spotify',
  },
  {
    id: 'youtube-music',
    label: 'YouTube Music',
    url: 'https://music.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw',
    platform: 'youtube-music',
  },
  {
    id: 'soundcloud',
    label: 'SoundCloud',
    url: 'https://soundcloud.com/julianaquedateotrodia',
    platform: 'soundcloud',
  },
  {
    id: 'tidal',
    label: 'TIDAL',
    url: 'https://tidal.com/artist/17771065/u',
    platform: 'tidal',
  },
  {
    id: 'apple-music',
    label: 'Apple Music',
    url: 'https://music.apple.com/us/artist/juliana-quédate-otro-dia/1491288826',
    platform: 'apple',
  },
  {
    id: 'deezer',
    label: 'Deezer',
    url: 'https://link.deezer.com/s/35ceITwSULjfyOfiEcgWm',
    platform: 'deezer',
  },
];

const MOBILE_APP_LINKS: Record<
  string,
  { androidIntent: string; iosScheme?: string; webUrl: string }
> = {
  instagram: {
    androidIntent:
      'intent://instagram.com/_u/julianaquedateotrodia/#Intent;action=android.intent.action.VIEW;package=com.instagram.android;scheme=https;S.browser_fallback_url=https%3A%2F%2Fwww.instagram.com%2Fjulianaquedateotrodia;end',
    iosScheme: 'instagram://user?username=julianaquedateotrodia',
    webUrl: 'https://www.instagram.com/julianaquedateotrodia',
  },
  youtube: {
    androidIntent:
      'intent://www.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw#Intent;action=android.intent.action.VIEW;package=com.google.android.youtube;scheme=https;S.browser_fallback_url=https%3A%2F%2Fwww.youtube.com%2F%40julianaquedateotrodia;end',
    iosScheme: 'youtube://www.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw',
    webUrl: 'https://www.youtube.com/@julianaquedateotrodia',
  },
  spotify: {
    androidIntent:
      'intent://artist/2m6iAL3gp5mysPREyfZTrR#Intent;action=android.intent.action.VIEW;scheme=spotify;package=com.spotify.music;S.browser_fallback_url=https%3A%2F%2Fopen.spotify.com%2Fartist%2F2m6iAL3gp5mysPREyfZTrR;end',
    iosScheme: 'spotify:artist:2m6iAL3gp5mysPREyfZTrR',
    webUrl: 'https://open.spotify.com/artist/2m6iAL3gp5mysPREyfZTrR',
  },
  'youtube-music': {
    androidIntent:
      'intent://music.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw#Intent;action=android.intent.action.VIEW;package=com.google.android.apps.youtube.music;scheme=https;S.browser_fallback_url=https%3A%2F%2Fmusic.youtube.com%2Fchannel%2FUC8s8HTaAtCBE5aKUcMLzIPw;end',
    iosScheme: 'youtubemusic://music.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw',
    webUrl: 'https://music.youtube.com/channel/UC8s8HTaAtCBE5aKUcMLzIPw',
  },
  soundcloud: {
    androidIntent:
      'intent://soundcloud.com/julianaquedateotrodia#Intent;action=android.intent.action.VIEW;package=com.soundcloud.android;scheme=https;S.browser_fallback_url=https%3A%2F%2Fsoundcloud.com%2Fjulianaquedateotrodia;end',
    webUrl: 'https://soundcloud.com/julianaquedateotrodia',
  },
  tidal: {
    androidIntent:
      'intent://tidal.com/artist/17771065/u#Intent;action=android.intent.action.VIEW;package=com.aspiro.tidal;scheme=https;S.browser_fallback_url=https%3A%2F%2Ftidal.com%2Fartist%2F17771065%2Fu;end',
    iosScheme: 'tidal://artist/17771065',
    webUrl: 'https://tidal.com/artist/17771065/u',
  },
  'apple-music': {
    androidIntent:
      'intent://music.apple.com/us/artist/juliana-qu%C3%A9date-otro-dia/1491288826#Intent;action=android.intent.action.VIEW;package=com.apple.android.music;scheme=https;S.browser_fallback_url=https%3A%2F%2Fmusic.apple.com%2Fus%2Fartist%2Fjuliana-qu%25C3%25A9date-otro-dia%2F1491288826;end',
    iosScheme: 'music://music.apple.com/us/artist/juliana-qu%C3%A9date-otro-dia/1491288826',
    webUrl: 'https://music.apple.com/us/artist/juliana-quédate-otro-dia/1491288826',
  },
  deezer: {
    androidIntent:
      'intent://link.deezer.com/s/35ceITwSULjfyOfiEcgWm#Intent;action=android.intent.action.VIEW;package=deezer.android.app;scheme=https;S.browser_fallback_url=https%3A%2F%2Flink.deezer.com%2Fs%2F35ceITwSULjfyOfiEcgWm;end',
    webUrl: 'https://link.deezer.com/s/35ceITwSULjfyOfiEcgWm',
  },
};

function getMobilePlatform(): 'android' | 'ios' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'android';
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua))
  ) {
    return 'ios';
  }
  return 'desktop';
}

function getAnchorPlatformProps(appId: string, webUrl: string) {
  const platform = getMobilePlatform();
  const config = MOBILE_APP_LINKS[appId];

  if (!config || platform === 'desktop') {
    return {
      href: webUrl,
      target: '_blank' as const,
      rel: 'noopener noreferrer',
    };
  }

  if (platform === 'android') {
    return {
      href: config.androidIntent,
    };
  }

  // iOS: keep standard href without target="_blank" so Universal Links & custom schemes route cleanly
  if (!config.iosScheme) {
    return {
      href: config.webUrl,
    };
  }

  const iosScheme = config.iosScheme;
  return {
    href: config.webUrl,
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      let settled = false;
      const cleanup = () => {
        settled = true;
        window.clearTimeout(fallbackTimer);
        document.removeEventListener('visibilitychange', onLeave);
        window.removeEventListener('pagehide', cleanup);
        window.removeEventListener('blur', cleanup);
      };
      const onLeave = () => {
        if (document.hidden) cleanup();
      };

      const fallbackTimer = window.setTimeout(() => {
        if (settled) return;
        cleanup();
        if (!document.hidden) {
          window.location.href = config.webUrl;
        }
      }, 950);

      document.addEventListener('visibilitychange', onLeave);
      window.addEventListener('pagehide', cleanup);
      window.addEventListener('blur', cleanup);

      window.location.href = iosScheme;
    },
  };
}

const DEFAULT_EVENTS: EventItem[] = [
  {
    id: 'concierto-boro-room',
    label: 'Boro Room — 14 de agosto',
    url: 'https://biomagencia.com',
  },
  {
    id: 'proximos-conciertos',
    label: 'Próximos conciertos',
    url: 'https://biomagencia.com',
  },
];

const DEFAULT_MERCH: MerchItem[] = [];
const DEFAULT_VIDEOS: VideoItem[] = [];

const LazyAdminAuthGate = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.AdminAuthGate }))
);
const LazyInlineAdminToolbar = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.InlineAdminToolbar }))
);
const LazyInlineEnVivoEditor = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.InlineEnVivoEditor }))
);
const LazyInlineMerchEditor = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.InlineMerchEditor }))
);
const LazyInlineVideosEditor = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.InlineVideosEditor }))
);
const LazyInlineContactEditor = lazy(() =>
  import('./AdminEditor').then((mod) => ({ default: mod.InlineContactEditor }))
);

function VectorTrianglesLogo({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 166 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={`Logo de ${BAND_NAME}`}
    >
      <polygon points="10,104 29.5,38 49,104" fill={LOGO_RED} />
      <polygon points="54,104 83,8 112,104" fill={LOGO_RED} />
      <polygon points="117,104 136.5,38 156,104" fill={LOGO_RED} />
    </svg>
  );
}

/**
 * 5.00s Total Choreography:
 * 0.00s - 1.20s : Initial hold — large yellow (left), small blue (middle), small red (right)
 * 1.20s - 2.05s : Middle blue triangle turns red from right to left
 * 2.05s - 2.90s : Left yellow triangle turns red from right to left
 * 2.90s - 3.70s : Large triangle moves to the center (small triangle slides left) to form logo
 * 3.60s - 4.25s : Band name fades in below the logo
 * 4.25s - 5.00s : Logo & band name dock seamlessly into the page layout
 */
function IntroAnimationLogo() {
  return (
    <div
      className="relative w-full aspect-[166/112]"
      role="img"
      aria-label={`Animación del logo de ${BAND_NAME}`}
    >
      <motion.div
        className="absolute z-10"
        style={{
          left: '6.0241%',
          bottom: '7.1429%',
          width: '34.9398%',
          height: '85.7143%',
        }}
        initial={{ x: '0%' }}
        animate={{ x: '75.8621%' }}
        transition={{
          duration: 0.8,
          delay: 2.9,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <svg viewBox="0 0 58 96" fill="none" className="w-full h-full block">
          <polygon points="0,96 29,0 58,96" fill={INTRO_YELLOW} />
        </svg>
        <motion.div
          className="absolute inset-0"
          initial={{ clipPath: 'inset(0 0 0 100%)' }}
          animate={{ clipPath: 'inset(0 0 0 0%)' }}
          transition={{
            duration: 0.85,
            delay: 2.05,
            ease: [0.4, 0, 0.2, 1],
          }}
        >
          <svg viewBox="0 0 58 96" fill="none" className="w-full h-full block">
            <polygon points="0,96 29,0 58,96" fill={LOGO_RED} />
          </svg>
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute z-0"
        style={{
          left: '43.9759%',
          bottom: '7.1429%',
          width: '23.4940%',
          height: '58.9286%',
        }}
        initial={{ x: '0%' }}
        animate={{ x: '-161.5385%' }}
        transition={{
          duration: 0.8,
          delay: 2.9,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
          <polygon points="0,66 19.5,0 39,66" fill={INTRO_BLUE} />
        </svg>
        <motion.div
          className="absolute inset-0"
          initial={{ clipPath: 'inset(0 0 0 100%)' }}
          animate={{ clipPath: 'inset(0 0 0 0%)' }}
          transition={{
            duration: 0.85,
            delay: 1.2,
            ease: [0.4, 0, 0.2, 1],
          }}
        >
          <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
            <polygon points="0,66 19.5,0 39,66" fill={LOGO_RED} />
          </svg>
        </motion.div>
      </motion.div>

      <div
        className="absolute z-0"
        style={{
          left: '70.4819%',
          bottom: '7.1429%',
          width: '23.4940%',
          height: '58.9286%',
        }}
      >
        <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
          <polygon points="0,66 19.5,0 39,66" fill={LOGO_RED} />
        </svg>
      </div>
    </div>
  );
}

/**
 * 5.20s Logo Replay closely matching the opening choreography:
 * 0.00s - 0.40s : Triangles slide out & reveal yellow (left) and blue (middle)
 * 0.40s - 2.20s : Extended hold in yellow, blue, and red (1.80s)
 * 2.20s - 3.30s : Middle blue triangle turns red from right to left (1.10s)
 * 3.30s - 4.40s : Left yellow triangle turns red from right to left (1.10s)
 * 4.40s - 5.20s : Fast settle back to center to reform the red logo (0.80s)
 */
function ReplayTrianglesAnimation() {
  return (
    <div
      className="relative w-full aspect-[166/112]"
      role="img"
      aria-label={`Repetición de animación del logo de ${BAND_NAME}`}
    >
      <motion.div
        className="absolute z-10"
        style={{
          left: '6.0241%',
          bottom: '7.1429%',
          width: '34.9398%',
          height: '85.7143%',
        }}
        initial={{ x: '75.8621%' }}
        animate={{ x: ['75.8621%', '0%', '0%', '75.8621%'] }}
        transition={{
          duration: 5.2,
          times: [0, 0.0769, 0.8462, 1],
          ease: [[0.16, 1, 0.3, 1], 'linear', [0.16, 1, 0.3, 1]],
        }}
      >
        <svg viewBox="0 0 58 96" fill="none" className="w-full h-full block">
          <polygon points="0,96 29,0 58,96" fill={INTRO_YELLOW} />
        </svg>
        <motion.div
          className="absolute inset-0"
          initial={{ clipPath: 'inset(0 0 0 0%)' }}
          animate={{
            clipPath: [
              'inset(0 0 0 0%)',
              'inset(0 0 0 100%)',
              'inset(0 0 0 100%)',
              'inset(0 0 0 0%)',
              'inset(0 0 0 0%)',
            ],
          }}
          transition={{
            duration: 5.2,
            times: [0, 0.0769, 0.6346, 0.8462, 1],
            ease: [[0.16, 1, 0.3, 1], 'linear', [0.4, 0, 0.2, 1], 'linear'],
          }}
        >
          <svg viewBox="0 0 58 96" fill="none" className="w-full h-full block">
            <polygon points="0,96 29,0 58,96" fill={LOGO_RED} />
          </svg>
        </motion.div>
      </motion.div>

      <motion.div
        className="absolute z-0"
        style={{
          left: '43.9759%',
          bottom: '7.1429%',
          width: '23.4940%',
          height: '58.9286%',
        }}
        initial={{ x: '-161.5385%' }}
        animate={{ x: ['-161.5385%', '0%', '0%', '-161.5385%'] }}
        transition={{
          duration: 5.2,
          times: [0, 0.0769, 0.8462, 1],
          ease: [[0.16, 1, 0.3, 1], 'linear', [0.16, 1, 0.3, 1]],
        }}
      >
        <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
          <polygon points="0,66 19.5,0 39,66" fill={INTRO_BLUE} />
        </svg>
        <motion.div
          className="absolute inset-0"
          initial={{ clipPath: 'inset(0 0 0 0%)' }}
          animate={{
            clipPath: [
              'inset(0 0 0 0%)',
              'inset(0 0 0 100%)',
              'inset(0 0 0 100%)',
              'inset(0 0 0 0%)',
              'inset(0 0 0 0%)',
            ],
          }}
          transition={{
            duration: 5.2,
            times: [0, 0.0769, 0.4231, 0.6346, 1],
            ease: [[0.16, 1, 0.3, 1], 'linear', [0.4, 0, 0.2, 1], 'linear'],
          }}
        >
          <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
            <polygon points="0,66 19.5,0 39,66" fill={LOGO_RED} />
          </svg>
        </motion.div>
      </motion.div>

      <div
        className="absolute z-0"
        style={{
          left: '70.4819%',
          bottom: '7.1429%',
          width: '23.4940%',
          height: '58.9286%',
        }}
      >
        <svg viewBox="0 0 39 66" fill="none" className="w-full h-full block">
          <polygon points="0,66 19.5,0 39,66" fill={LOGO_RED} />
        </svg>
      </div>
    </div>
  );
}

function FlyerStarOrnament({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 1L14.1 7.2L19.8 4.2L16.8 9.9L23 12L16.8 14.1L19.8 19.8L14.1 16.8L12 23L9.9 16.8L4.2 19.8L7.2 14.1L1 12L7.2 9.9L4.2 4.2L9.9 7.2L12 1Z" />
    </svg>
  );
}

function MailIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="M3.5 6.5 12 13l8.5-6.5" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function YouTubeIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22.54 7.42a2.78 2.78 0 0 0-1.95-1.96C18.88 5 12 5 12 5s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 7.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 4.58 2.78 2.78 0 0 0 1.95 1.96C5.12 19 12 19 12 19s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-4.58ZM9.75 15.02V8.98L15.45 12l-5.7 3.02Z" />
    </svg>
  );
}

function SpotifyIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.58 14.42a.62.62 0 0 1-.85.21c-2.34-1.43-5.29-1.75-8.76-.96a.62.62 0 1 1-.28-1.21c3.8-.87 7.06-.49 9.68 1.11a.62.62 0 0 1 .21.85Zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.68-1.65-6.77-2.12-9.94-1.16a.78.78 0 1 1-.45-1.49c3.62-1.1 8.13-.57 11.2 1.32a.78.78 0 0 1 .26 1.07Zm.11-2.83c-3.22-1.91-8.52-2.09-11.59-1.16a.94.94 0 1 1-.54-1.79c3.53-1.07 9.39-.86 13.09 1.33a.94.94 0 0 1-.96 1.62Z" />
    </svg>
  );
}

function YouTubeMusicIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" />
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="#050505" strokeWidth="1.25" />
      <polygon points="10.2,8.9 15.8,12 10.2,15.1" fill="#050505" />
    </svg>
  );
}

function SoundCloudIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="0.9" y="13.5" width="1.2" height="4" rx="0.6" />
      <rect x="2.8" y="11.4" width="1.2" height="6.1" rx="0.6" />
      <rect x="4.7" y="12.3" width="1.2" height="5.2" rx="0.6" />
      <rect x="6.6" y="9.4" width="1.2" height="8.1" rx="0.6" />
      <rect x="8.5" y="10.4" width="1.2" height="7.1" rx="0.6" />
      <rect x="10.4" y="8.4" width="1.2" height="9.1" rx="0.6" />
      <path d="M12.4 17.5h7.9a2.8 2.8 0 0 0 .3-5.58 4.4 4.4 0 0 0-8.2-1.37v6.95Z" />
    </svg>
  );
}

function TidalIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <polygon points="5.6,5.6 8.8,8.8 5.6,12 2.4,8.8" />
      <polygon points="12,5.6 15.2,8.8 12,12 8.8,8.8" />
      <polygon points="18.4,5.6 21.6,8.8 18.4,12 15.2,8.8" />
      <polygon points="12,12 15.2,15.2 12,18.4 8.8,15.2" />
    </svg>
  );
}

function AppleMusicIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  );
}

function DeezerIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <rect x="1.8" y="15.4" width="4" height="2.9" rx="0.6" />
      <rect x="1.8" y="11" width="4" height="2.9" rx="0.6" />
      <rect x="7.3" y="15.4" width="4" height="2.9" rx="0.6" />
      <rect x="12.8" y="15.4" width="4" height="2.9" rx="0.6" />
      <rect x="12.8" y="11" width="4" height="2.9" rx="0.6" />
      <rect x="12.8" y="6.6" width="4" height="2.9" rx="0.6" />
      <rect x="18.3" y="15.4" width="4" height="2.9" rx="0.6" />
      <rect x="18.3" y="11" width="4" height="2.9" rx="0.6" />
    </svg>
  );
}

function MusicPlatformIcon({
  platform,
  className = 'w-6 h-6',
}: {
  platform: MusicPlatform;
  className?: string;
}) {
  switch (platform) {
    case 'spotify':
      return <SpotifyIcon className={className} />;
    case 'youtube-music':
      return <YouTubeMusicIcon className={className} />;
    case 'soundcloud':
      return <SoundCloudIcon className={className} />;
    case 'tidal':
      return <TidalIcon className={className} />;
    case 'apple':
      return <AppleMusicIcon className={className} />;
    case 'deezer':
      return <DeezerIcon className={className} />;
  }
}

function BandTitleLines() {
  return (
    <>
      <span className="block">Juliana Quédate</span>
      <span className="block">Otro Día</span>
    </>
  );
}

function SectionDivider({
  title,
  id,
  onStarClick,
  onRightEdgeClick,
}: {
  title: string;
  id: string;
  onStarClick?: () => void;
  onRightEdgeClick?: () => void;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-3 mb-2.5">
        <span className="h-px flex-1 bg-[#DD2B2B]/35" />
        <span onClick={onStarClick} className="inline-flex shrink-0 select-none p-2 -m-2">
          <FlyerStarOrnament className="w-3.5 h-3.5 text-[#DD2B2B]" />
        </span>
        <div className="h-px flex-1 bg-[#DD2B2B]/35 relative flex items-center justify-end">
          {onRightEdgeClick && (
            <span
              onClick={onRightEdgeClick}
              role="button"
              aria-label="Acceso"
              tabIndex={-1}
              className="absolute -right-3 -top-4 -bottom-4 w-14 select-none cursor-default z-10"
            />
          )}
        </div>
      </div>
      <h2
        id={id}
        className="font-editorial italic font-semibold text-sm tracking-[0.14em] uppercase text-[#DD2B2B] text-center"
      >
        {title}
      </h2>
    </div>
  );
}

function sanitizeHref(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URLs
  }
  return '#';
}

function EventLinkCard({ item }: { item: EventItem }) {
  return (
    <a
      href={sanitizeHref(item.url)}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center justify-center w-full min-h-[56px] px-5 py-3.5 bg-[#0A0809] border border-[#DD2B2B]/25 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
    >
      <span className="font-editorial font-semibold text-[15px] tracking-wide text-[#F4EFEA] group-hover:text-white truncate">
        {item.label}
      </span>
    </a>
  );
}

function YouTubeEmbedCard({ item, index }: { item: VideoItem; index: number }) {
  const embedUrl = getYouTubeEmbedUrl(item.url);
  if (!embedUrl) return null;

  return (
    <div className="w-full aspect-video bg-[#0A0809] border border-[#DD2B2B]/25 overflow-hidden">
      <iframe
        src={embedUrl}
        title={`${BAND_NAME} — Video ${index + 1}`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className="w-full h-full border-0"
      />
    </div>
  );
}

function MerchProductCard({
  item,
  onSelect,
}: {
  item: MerchItem;
  onSelect: (item: MerchItem) => void;
}) {
  const [imgError, setImgError] = useState(false);
  const cropX = item.cropX ?? 50;
  const cropY = item.cropY ?? 50;
  const cropZoom = item.cropZoom ?? 1;

  useEffect(() => {
    setImgError(false);
  }, [item.imageUrl]);

  return (
    <article className="w-full">
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-label={`Ampliar foto de ${item.title}`}
        className="group block w-full text-left cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-4"
      >
        <div className="w-full aspect-square overflow-hidden bg-[#0A0809] border border-[#DD2B2B]/25 group-hover:border-[#DD2B2B] transition-colors duration-150">
          {!imgError && item.imageUrl ? (
            <div className="w-full h-full group-hover:scale-[1.02] transition-transform duration-300">
              <img
                src={item.imageUrl}
                alt={item.title}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                style={{
                  objectPosition: `${cropX}% ${cropY}%`,
                  transform: cropZoom > 1 ? `scale(${cropZoom})` : undefined,
                  transformOrigin: `${cropX}% ${cropY}%`,
                }}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#110809] to-[#050505] p-6">
              <ShoppingBag className="w-10 h-10 text-[#DD2B2B]/70" />
              <span className="font-editorial italic text-sm text-[#A39A96] text-center">
                {item.title}
              </span>
            </div>
          )}
        </div>
        <h3 className="mt-2.5 font-editorial font-semibold text-xs sm:text-sm tracking-wide text-[#F4EFEA] group-hover:text-white text-center leading-snug line-clamp-2">
          {item.title}
        </h3>
      </button>
    </article>
  );
}

function MerchZoomLightbox({
  item,
  onClose,
}: {
  item: MerchItem;
  onClose: () => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchStartRef = useRef<{
    distance: number;
    scale: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const lastTapRef = useRef<number>(0);

  const clampPan = (nextX: number, nextY: number, nextScale: number) => {
    if (nextScale <= 1 || !stageRef.current) {
      return { x: 0, y: 0 };
    }
    const rect = stageRef.current.getBoundingClientRect();
    const maxX = ((nextScale - 1) * rect.width) / 2;
    const maxY = ((nextScale - 1) * rect.height) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const applyScale = (targetScale: number, focusClientX?: number, focusClientY?: number) => {
    const clampedScale = Math.max(1, Math.min(4, targetScale));
    if (clampedScale === 1) {
      setScale(1);
      setPan({ x: 0, y: 0 });
      return;
    }

    if (focusClientX !== undefined && focusClientY !== undefined && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      const offsetX = focusClientX - (rect.left + rect.width / 2);
      const offsetY = focusClientY - (rect.top + rect.height / 2);
      const ratio = clampedScale / scale;
      const nextX = pan.x * ratio - offsetX * (ratio - 1);
      const nextY = pan.y * ratio - offsetY * (ratio - 1);
      setScale(clampedScale);
      setPan(clampPan(nextX, nextY, clampedScale));
      return;
    }

    setScale(clampedScale);
    setPan((prev) => clampPan(prev.x, prev.y, clampedScale));
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const distance = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        distance: Math.max(1, distance),
        scale,
        panX: pan.x,
        panY: pan.y,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      dragStartRef.current = null;
      setIsDragging(false);
    } else if (pointersRef.current.size === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        if (scale > 1.05) {
          applyScale(1);
        } else {
          applyScale(2.5, event.clientX, event.clientY);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1) {
        dragStartRef.current = {
          x: event.clientX,
          y: event.clientY,
          panX: pan.x,
          panY: pan.y,
        };
        setIsDragging(true);
      }
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const currentDistance = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextScale = Math.max(
        1,
        Math.min(4, pinchStartRef.current.scale * (currentDistance / pinchStartRef.current.distance))
      );
      const currentMidX = (pts[0].x + pts[1].x) / 2;
      const currentMidY = (pts[0].y + pts[1].y) / 2;
      const deltaMidX = currentMidX - pinchStartRef.current.midX;
      const deltaMidY = currentMidY - pinchStartRef.current.midY;

      setScale(nextScale);
      setPan(
        clampPan(
          pinchStartRef.current.panX + deltaMidX,
          pinchStartRef.current.panY + deltaMidY,
          nextScale
        )
      );
      return;
    }

    if (pointersRef.current.size === 1 && dragStartRef.current && scale > 1) {
      const dx = event.clientX - dragStartRef.current.x;
      const dy = event.clientY - dragStartRef.current.y;
      setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, scale));
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  const applyScaleRef = useRef(applyScale);
  applyScaleRef.current = applyScale;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const onNativeWheel = (event: WheelEvent) => {
      event.preventDefault();
      const zoomFactor = event.deltaY < 0 ? 1.18 : 0.85;
      applyScaleRef.current(scale * zoomFactor, event.clientX, event.clientY);
    };

    stage.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onNativeWheel);
  }, [scale]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => {
        if (scale === 1) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar imagen"
        className="absolute top-4 right-4 z-10 w-11 h-11 flex items-center justify-center text-zinc-300 hover:text-white border border-[#DD2B2B]/35 hover:border-[#DD2B2B] bg-[#0A0809] transition-colors focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
      >
        <X className="w-5 h-5" />
      </button>

      <div
        ref={stageRef}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full max-w-lg aspect-square overflow-hidden bg-[#0A0809] border border-[#DD2B2B]/30 touch-none select-none ${
          scale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        {!imgError && item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setImgError(true)}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
              transition:
                isDragging || pinchStartRef.current
                  ? 'none'
                  : 'transform 150ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            className="w-full h-full object-contain will-change-transform"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#DD2B2B]/70 p-6">
            <ShoppingBag className="w-12 h-12" />
            <span className="font-editorial italic text-sm text-[#A39A96] text-center">
              Imagen no disponible
            </span>
          </div>
        )}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="mt-4 w-full max-w-lg flex items-center justify-center"
      >
        <p className="font-editorial font-semibold text-base text-[#F4EFEA] text-center truncate">
          {item.title}
        </p>
      </div>
    </motion.div>
  );
}

const SETTLE_TRANSITION = {
  duration: 0.75,
  ease: [0.16, 1, 0.3, 1] as const,
};

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050505] text-[#F4EFEA] flex items-center justify-center px-5 text-center">
          <p className="font-editorial italic text-sm text-[#DD2B2B]">
            Ocurrió un problema cargando la página. Recarga para intentar de nuevo.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [isReplayingLogo, setIsReplayingLogo] = useState<boolean>(false);
  const [logoReplayCount, setLogoReplayCount] = useState<number>(0);
  const [zoomedItem, setZoomedItem] = useState<MerchItem | null>(null);

  const [events, setEvents] = useState<EventItem[]>(DEFAULT_EVENTS);
  const [merch, setMerch] = useState<MerchItem[]>(DEFAULT_MERCH);
  const [videos, setVideos] = useState<VideoItem[]>(DEFAULT_VIDEOS);
  const [email, setEmail] = useState<string>('');
  const [contact, setContact] = useState<string>('');

  const [showAdminPrompt, setShowAdminPrompt] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [draftEvents, setDraftEvents] = useState<EventItem[]>(DEFAULT_EVENTS);
  const [draftMerch, setDraftMerch] = useState<MerchItem[]>(DEFAULT_MERCH);
  const [draftVideos, setDraftVideos] = useState<VideoItem[]>(DEFAULT_VIDEOS);
  const [draftEmail, setDraftEmail] = useState<string>('');
  const [draftContact, setDraftContact] = useState<string>('');
  const [savingAdmin, setSavingAdmin] = useState<boolean>(false);
  const [adminStatusMsg, setAdminStatusMsg] = useState<string>('');
  const [adminErrorMsg, setAdminErrorMsg] = useState<string>('');

  const adminTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  useEffect(() => {
    let active = true;

    if (typeof window !== 'undefined' && !window.history.state) {
      window.history.replaceState({ view: 'home' }, '');
    }

    fetchPublicSiteContent()
      .then((data: BandContent | null) => {
        if (!active || !data) return;
        setEvents(data.events);
        setDraftEvents(data.events);
        setMerch(data.merch);
        setDraftMerch(data.merch);
        const loadedVideos = Array.isArray(data.videos) ? data.videos : [];
        setVideos(loadedVideos);
        setDraftVideos(loadedVideos);
        if (typeof data.email === 'string') {
          setEmail(data.email);
          setDraftEmail(data.email);
        }
        if (typeof data.contact === 'string') {
          setContact(data.contact);
          setDraftContact(data.contact);
        }
      })
      .catch(() => {
        // Fallback smoothly to initial bundled data
      });

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as { view?: string } | null;
      if (state?.view !== 'zoom') {
        setZoomedItem(null);
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      active = false;
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  useEffect(() => {
    if (!showIntro) return;

    const timer = window.setTimeout(() => {
      setShowIntro(false);
    }, 4250);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowIntro(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showIntro]);

  useEffect(() => {
    if (!isReplayingLogo) return;

    const timer = window.setTimeout(() => {
      setIsReplayingLogo(false);
    }, 5250);

    return () => window.clearTimeout(timer);
  }, [isReplayingLogo, logoReplayCount]);

  const handleLogoReplay = () => {
    if (isReplayingLogo) return;
    setLogoReplayCount((count) => count + 1);
    setIsReplayingLogo(true);
  };

  const handleAdminAccessTap = () => {
    if (adminUser) return;
    const now = Date.now();
    if (now - adminTapRef.current.lastTap > 1500) {
      adminTapRef.current.count = 1;
    } else {
      adminTapRef.current.count += 1;
    }
    adminTapRef.current.lastTap = now;

    if (adminTapRef.current.count >= 3) {
      adminTapRef.current.count = 0;
      setShowAdminPrompt(true);
    }
  };

  const handleAdminAuthenticated = (user: User) => {
    setAdminUser(user);
    setShowAdminPrompt(false);
    setDraftEvents(events);
    setDraftMerch(merch);
    setDraftVideos(videos);
    setDraftEmail(email);
    setDraftContact(contact);
    setAdminStatusMsg('');
    setAdminErrorMsg('');
  };

  const handleSaveAdmin = async () => {
    if (!adminUser || savingAdmin) return;
    setSavingAdmin(true);
    setAdminStatusMsg('');
    setAdminErrorMsg('');

    const { saveAdminContent } = await import('./AdminEditor');
    const result = await saveAdminContent({
      events: draftEvents,
      merch: draftMerch,
      videos: draftVideos,
      email: draftEmail,
      contact: draftContact,
    });

    setSavingAdmin(false);
    if (!result.ok || !result.content) {
      setAdminErrorMsg(result.error || 'No se pudo guardar.');
      return;
    }

    setEvents(result.content.events);
    setMerch(result.content.merch);
    const savedVideos = result.content.videos ?? [];
    setVideos(savedVideos);
    setDraftVideos(savedVideos);
    if (typeof result.content.email === 'string') {
      setEmail(result.content.email);
      setDraftEmail(result.content.email);
    }
    if (typeof result.content.contact === 'string') {
      setContact(result.content.contact);
      setDraftContact(result.content.contact);
    }
    setDraftEvents(result.content.events);
    setDraftMerch(result.content.merch);
    setAdminStatusMsg('Cambios guardados.');
  };

  const handleExitAdmin = () => {
    setAdminUser(null);
    setShowAdminPrompt(false);
    setAdminStatusMsg('');
    setAdminErrorMsg('');
  };

  const handleSignOutAdmin = async () => {
    handleExitAdmin();
    try {
      const { signOutAdmin } = await import('./AdminEditor');
      await signOutAdmin();
    } catch {
      // ignore sign-out error
    }
  };

  const isAdmin = Boolean(adminUser);
  const resolvedEmail =
    (isAdmin ? draftEmail : email).trim() ||
    ((isAdmin ? draftContact : contact).match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] ?? '');

  const handleEmailFallbackClick = () => {
    const contactEl = document.getElementById('contacto-heading');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <AppErrorBoundary>
    <MotionConfig reducedMotion="never">
      <LayoutGroup>
        <div className="min-h-screen bg-[#050505] text-[#F4EFEA] selection:bg-[#DD2B2B] selection:text-white">
          <AnimatePresence>
            {showIntro && (
              <motion.div
                key="intro-backdrop"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="fixed inset-0 z-40 bg-[#050505]"
              />
            )}
          </AnimatePresence>

          {showIntro && (
            <div className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-center px-5">
              <motion.div
                layoutId="band-logo"
                transition={{ layout: SETTLE_TRANSITION }}
                className="w-44 sm:w-52"
              >
                <IntroAnimationLogo />
              </motion.div>

              <motion.h1
                layoutId="band-title"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  opacity: { duration: 0.65, delay: 3.6, ease: [0.16, 1, 0.3, 1] },
                  y: { duration: 0.65, delay: 3.6, ease: [0.16, 1, 0.3, 1] },
                  layout: SETTLE_TRANSITION,
                }}
                className="mt-6 font-gothic text-[2rem] sm:text-[2.4rem] leading-[1.15] tracking-[0.015em] text-[#F4EFEA] text-center"
              >
                <BandTitleLines />
              </motion.h1>
            </div>
          )}

            <main className="w-full max-w-md mx-auto px-5 pt-14 sm:pt-20 pb-16 flex flex-col items-center">
              <div className="flex flex-col items-center text-center min-h-[200px]">
                {!showIntro && (
                  <>
                    <motion.div
                      layoutId="band-logo"
                      transition={{ layout: SETTLE_TRANSITION }}
                      className="w-32 sm:w-36"
                    >
                      <button
                        type="button"
                        onClick={handleLogoReplay}
                        aria-label="Repetir animación del logo"
                        className="block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-4"
                      >
                        {isReplayingLogo ? (
                          <ReplayTrianglesAnimation key={logoReplayCount} />
                        ) : (
                          <VectorTrianglesLogo />
                        )}
                      </button>
                    </motion.div>

                    <motion.h1
                      layoutId="band-title"
                      initial={{ opacity: 1 }}
                      animate={{ opacity: 1 }}
                      transition={{
                        opacity: { duration: 0.25 },
                        layout: SETTLE_TRANSITION,
                      }}
                      className="mt-6 font-gothic text-[2rem] sm:text-[2.4rem] leading-[1.15] tracking-[0.015em] text-[#F4EFEA] text-center"
                    >
                      <BandTitleLines />
                    </motion.h1>
                  </>
                )}

                <motion.nav
                  aria-label="Enlaces principales"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: showIntro ? 0 : 1, y: showIntro ? 10 : 0 }}
                  transition={{
                    duration: 0.45,
                    delay: showIntro ? 0 : 0.3,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="mt-5 flex items-center justify-center gap-3"
                >
                  {resolvedEmail ? (
                    <a
                      href={`mailto:${resolvedEmail}`}
                      aria-label={`Enviar correo a ${BAND_NAME}`}
                      title="Correo"
                      className="w-11 h-11 flex items-center justify-center border border-transparent hover:border-[#DD2B2B]/40 text-[#DD2B2B] hover:text-[#FF4242] hover:bg-[#DD2B2B]/10 hover:-translate-y-0.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
                    >
                      <MailIcon className="w-6 h-6" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEmailFallbackClick}
                      aria-label={`Contacto por correo de ${BAND_NAME}`}
                      title="Correo"
                      className="w-11 h-11 flex items-center justify-center border border-transparent hover:border-[#DD2B2B]/40 text-[#DD2B2B] hover:text-[#FF4242] hover:bg-[#DD2B2B]/10 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
                    >
                      <MailIcon className="w-6 h-6" />
                    </button>
                  )}

                  {QUICK_ICONS.map((item) => (
                    <a
                      key={item.id}
                      {...getAnchorPlatformProps(item.id, item.url)}
                      aria-label={`${BAND_NAME} en ${item.name}`}
                      title={item.name}
                      className="w-11 h-11 flex items-center justify-center border border-transparent hover:border-[#DD2B2B]/40 text-[#DD2B2B] hover:text-[#FF4242] hover:bg-[#DD2B2B]/10 hover:-translate-y-0.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
                    >
                      {item.id === 'instagram' && <InstagramIcon className="w-6 h-6" />}
                      {item.id === 'youtube' && <YouTubeIcon className="w-6 h-6" />}
                    </a>
                  ))}
                </motion.nav>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: showIntro ? 0 : 1, y: showIntro ? 14 : 0 }}
                transition={{
                  duration: 0.5,
                  delay: showIntro ? 0 : 0.35,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="w-full mt-10 space-y-9"
              >
                {isAdmin && (
                  <Suspense fallback={null}>
                    <LazyInlineAdminToolbar
                      saving={savingAdmin}
                      statusMsg={adminStatusMsg}
                      errorMsg={adminErrorMsg}
                      onSave={handleSaveAdmin}
                      onExit={handleExitAdmin}
                      onSignOut={handleSignOutAdmin}
                    />
                  </Suspense>
                )}

                {showAdminPrompt && !isAdmin && (
                  <Suspense fallback={null}>
                    <LazyAdminAuthGate
                      onAuthenticated={handleAdminAuthenticated}
                      onCancel={() => setShowAdminPrompt(false)}
                    />
                  </Suspense>
                )}

                {/* 1. Música */}
                <section aria-labelledby="musica-heading" className="relative">
                  <SectionDivider
                    title="Música"
                    id="musica-heading"
                    onRightEdgeClick={handleAdminAccessTap}
                  />
                  <div className="flex items-center justify-center gap-3 sm:gap-6 pt-1">
                    {MUSIC_LINKS.map((link) => (
                      <a
                        key={link.id}
                        {...getAnchorPlatformProps(link.id, link.url)}
                        aria-label={link.label}
                        title={link.label}
                        className="w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center text-[#DD2B2B] hover:text-[#FF4242] hover:-translate-y-0.5 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#DD2B2B] focus-visible:outline-offset-2"
                      >
                        <MusicPlatformIcon
                          platform={link.platform}
                          className="w-6 h-6 sm:w-7 sm:h-7"
                        />
                      </a>
                    ))}
                  </div>
                </section>

                {/* 2. En vivo: hidden for visitors when there are no events */}
                {(isAdmin || events.length > 0) && (
                  <section aria-labelledby="en-vivo-heading">
                    <SectionDivider title="En vivo" id="en-vivo-heading" />
                    {isAdmin ? (
                      <Suspense fallback={null}>
                        <LazyInlineEnVivoEditor
                          events={draftEvents}
                          onChange={setDraftEvents}
                        />
                      </Suspense>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {events.map((item) => (
                          <EventLinkCard key={item.id} item={item} />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* 3. Merch */}
                {(isAdmin || merch.length > 0) && (
                  <section aria-labelledby="merch-heading">
                    <SectionDivider
                      title="Merch"
                      id="merch-heading"
                    />

                    {isAdmin && adminUser ? (
                      <Suspense fallback={null}>
                        <LazyInlineMerchEditor
                          merch={draftMerch}
                          onChange={setDraftMerch}
                        />
                      </Suspense>
                    ) : (
                      <>
                        <p className="font-editorial italic text-xs text-[#DD2B2B] text-center -mt-1.5 mb-4 tracking-wide">
                          Preguntar por disponibilidad
                        </p>
                        <div
                          className={
                            merch.length === 1
                              ? 'max-w-[260px] mx-auto w-full'
                              : 'grid grid-cols-2 gap-3.5 sm:gap-4.5'
                          }
                        >
                          {merch.map((item) => (
                            <MerchProductCard
                              key={item.id}
                              item={item}
                              onSelect={(selected) => {
                                window.history.pushState({ view: 'zoom' }, '');
                                setZoomedItem(selected);
                              }}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </section>
                )}

                {/* 4. Videos */}
                {(isAdmin || videos.length > 0) && (
                  <section aria-labelledby="videos-heading">
                    <SectionDivider title="Videos" id="videos-heading" />
                    {isAdmin ? (
                      <Suspense fallback={null}>
                        <LazyInlineVideosEditor
                          videos={draftVideos}
                          onChange={setDraftVideos}
                        />
                      </Suspense>
                    ) : (
                      <div className="flex flex-col gap-4">
                        {videos.map((item, idx) => (
                          <YouTubeEmbedCard key={item.id} item={item} index={idx} />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* 5. Contacto */}
                {(isAdmin || (contact && contact.trim().length > 0)) && (
                  <section aria-labelledby="contacto-heading">
                    <SectionDivider title="Contacto" id="contacto-heading" />
                    {isAdmin ? (
                      <Suspense fallback={null}>
                        <LazyInlineContactEditor
                          email={draftEmail}
                          contact={draftContact}
                          onEmailChange={setDraftEmail}
                          onChange={setDraftContact}
                        />
                      </Suspense>
                    ) : (
                      <div className="bg-[#0A0809] border border-[#DD2B2B]/25 p-5 text-center">
                        <p className="font-editorial text-sm text-[#F4EFEA] whitespace-pre-line leading-relaxed">
                          {contact}
                        </p>
                      </div>
                    )}
                  </section>
                )}
              </motion.div>
            </main>

          <AnimatePresence>
            {zoomedItem && (
              <MerchZoomLightbox
                item={zoomedItem}
                onClose={() => {
                  if (window.history.state?.view === 'zoom') {
                    window.history.back();
                  } else {
                    setZoomedItem(null);
                  }
                }}
              />
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
    </MotionConfig>
    </AppErrorBoundary>
  );
}
