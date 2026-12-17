// Downloads page: put the card for this visitor's device first and say which device we found.
// The page works without this script: every card is already there, in a sensible order.
type Os = 'android' | 'ios' | 'windows' | 'mac' | 'linux' | 'other';
const NAMES: Record<Os, string> = { android: 'an Android device', ios: 'an iPhone or iPad', windows: 'a Windows computer', mac: 'a Mac', linux: 'a Linux computer', other: 'this device' };

export function detectOs(ua: string, platform: string, touchPoints: number): Os {
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(platform) && touchPoints > 1)) return 'ios';
  if (/CrOS/i.test(ua)) return 'other';
  if (/Win/i.test(platform) || /Windows/i.test(ua)) return 'windows';
  if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)) return 'mac';
  if (/Linux|X11/i.test(platform + ' ' + ua)) return 'linux';
  return 'other';
}

export function initDownloads(): void {
  const root = document.querySelector<HTMLElement>('[data-dl]');
  if (!root) return;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const os = detectOs(nav.userAgent || '', (nav.userAgentData && nav.userAgentData.platform) || nav.platform || '', nav.maxTouchPoints || 0);
  const card = root.querySelector<HTMLElement>('.dl-card[data-os="' + os + '"]');
  const grid = root.querySelector<HTMLElement>('.dl-grid');
  if (card && grid && os !== 'other') {
    card.classList.add('is-yours');
    grid.insertBefore(card, grid.firstElementChild);
    const tag = document.createElement('span');
    tag.className = 'dl-tag';
    tag.textContent = 'Your device';
    card.insertBefore(tag, card.firstChild);
  }
  const found = root.querySelector<HTMLElement>('[data-dl-found]');
  if (found && os !== 'other') {
    found.textContent = 'You are on ' + NAMES[os] + '. Its card is first.';
    found.hidden = false;
  }
}
