import { signal } from '@preact/signals';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
export const installEvent = signal<BeforeInstallPromptEvent | null>(null);
export const installed = signal<boolean>(matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent.value = e as BeforeInstallPromptEvent;
});
window.addEventListener('appinstalled', () => {
  installed.value = true;
  installEvent.value = null;
});
export const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
