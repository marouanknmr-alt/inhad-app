import { SoundStyle } from '../types';

// Synthesized Web Audio API chimes — works 100% offline with zero external audio files.

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {
      // Autoplay policies may block resume until user gesture.
    });
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine'
) {
  const safeVol = Math.max(0.001, Math.min(0.45, volume));
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    safeVol,
    ctx.currentTime + startOffset + 0.018
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.03);
}

export type PlayableSound = SoundStyle | 'celebrate' | 'tick_done' | 'check';

export function playAlertSound(kind: PlayableSound, volumeScale = 0.85) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const v = Math.max(0.15, Math.min(1, volumeScale));

  try {
    switch (kind) {
      case 'bell':
        // Soft harmonic C-E-G bell
        playTone(ctx, 523.25, 0, 0.42, 0.2 * v, 'sine');
        playTone(ctx, 659.25, 0.16, 0.5, 0.18 * v, 'sine');
        playTone(ctx, 783.99, 0.32, 0.72, 0.16 * v, 'sine');
        break;

      case 'morning':
        // Warm ascending chord progression
        playTone(ctx, 392.0, 0, 0.28, 0.18 * v, 'triangle'); // G4
        playTone(ctx, 493.88, 0.14, 0.28, 0.18 * v, 'triangle'); // B4
        playTone(ctx, 587.33, 0.28, 0.32, 0.2 * v, 'triangle'); // D5
        playTone(ctx, 783.99, 0.44, 0.6, 0.2 * v, 'sine'); // G5
        break;

      case 'radar':
        // Clean sonar ping repeated twice
        playTone(ctx, 880, 0, 0.22, 0.2 * v, 'sine');
        playTone(ctx, 1174.66, 0.04, 0.35, 0.11 * v, 'sine');
        playTone(ctx, 880, 0.48, 0.22, 0.2 * v, 'sine');
        playTone(ctx, 1174.66, 0.52, 0.38, 0.12 * v, 'sine');
        break;

      case 'classic':
        // Classic digital watch triple-beep
        for (let i = 0; i < 2; i++) {
          const base = i * 0.55;
          playTone(ctx, 1046.5, base, 0.09, 0.2 * v, 'square');
          playTone(ctx, 1046.5, base + 0.13, 0.09, 0.2 * v, 'square');
          playTone(ctx, 1046.5, base + 0.26, 0.09, 0.2 * v, 'square');
        }
        break;

      case 'wake':
        // Strong rhythmic wake-up alarm
        playTone(ctx, 659.25, 0, 0.18, 0.25 * v, 'sawtooth');
        playTone(ctx, 880, 0.2, 0.18, 0.25 * v, 'sawtooth');
        playTone(ctx, 659.25, 0.46, 0.18, 0.25 * v, 'sawtooth');
        playTone(ctx, 987.77, 0.66, 0.3, 0.28 * v, 'triangle');
        break;

      case 'urgent':
        // Sharp high-energy double pulse
        playTone(ctx, 740, 0, 0.14, 0.26 * v, 'triangle');
        playTone(ctx, 987.77, 0.16, 0.14, 0.26 * v, 'triangle');
        playTone(ctx, 740, 0.4, 0.14, 0.28 * v, 'triangle');
        playTone(ctx, 1174.66, 0.56, 0.32, 0.3 * v, 'triangle');
        break;

      case 'celebrate':
        playTone(ctx, 523.25, 0, 0.26, 0.18 * v, 'sine');
        playTone(ctx, 659.25, 0.13, 0.26, 0.18 * v, 'sine');
        playTone(ctx, 783.99, 0.26, 0.3, 0.2 * v, 'sine');
        playTone(ctx, 1046.5, 0.42, 0.78, 0.22 * v, 'sine');
        break;

      case 'tick_done':
        playTone(ctx, 587.33, 0, 0.28, 0.18 * v, 'sine');
        playTone(ctx, 880, 0.16, 0.55, 0.2 * v, 'sine');
        break;

      case 'check':
        // Subtle crisp checkmark pop
        playTone(ctx, 523.25, 0, 0.09, 0.14 * v, 'sine');
        playTone(ctx, 783.99, 0.07, 0.16, 0.15 * v, 'sine');
        break;
    }
  } catch {
    // Ignore audio playback errors in restricted environments.
  }
}

export function canUseBrowserNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!canUseBrowserNotifications()) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const result = await Notification.requestPermission();
    return result === 'granted';
  } catch {
    return false;
  }
}

/**
 * Prefers Service Worker showNotification (better background support on Android/PWA),
 * falling back to standard Window Notification API.
 */
export async function sendBrowserNotification(title: string, body: string) {
  if (!canUseBrowserNotifications()) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          dir: 'rtl',
          lang: 'ar',
          tag: 'inhad-task-alert',
          renotify: true,
        } as NotificationOptions);
        return;
      }
    }
  } catch {
    // Fallback below
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      dir: 'rtl',
      lang: 'ar',
    });
  } catch {
    // Ignore notification errors inside sandboxed iframes.
  }
}
