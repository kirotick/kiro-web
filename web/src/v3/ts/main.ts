// KIRO website v3. Each part starts on its own, so a fault in one never blanks the page:
// the HTML already holds every word; the scripts only add the slide picker and the counting total.
import { initHero } from './hero.js';
import { initNav } from './nav.js';
import { initFaq } from './faq.js';
import { initContact } from './forms.js';
import { initBlogFilters } from './filters.js';
import { initTabs } from './tabs.js';
import { initSticky } from './sticky.js';
import { initCountryPick } from './cpick.js';
import { initL10n } from './l10n.js';
import { initDownloads } from './downloads.js';
import { initDeletion } from './deletion.js';

function safely(name: string, fn: () => void): void {
  try { fn(); } catch (e) { console.warn('KIRO ' + name + ' did not start', e); }
}

safely('menu', initNav);
safely('faq', initFaq);
safely('contact form', initContact);
safely('blog filters', initBlogFilters);
safely('tabs', initTabs);
safely('sticky button', initSticky);
safely('country words', initL10n);
safely('country card', initCountryPick);
safely('downloads', initDownloads);
safely('delete account', initDeletion);
const hero = document.querySelector<HTMLElement>('[data-hero]');
if (hero) safely('hero', () => initHero(hero));
document.documentElement.classList.add('js');
