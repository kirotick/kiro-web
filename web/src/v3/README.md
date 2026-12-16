# KIRO website v3 (home page)

```
web/src/v3/
  pages/*.html          one file per page (Home, Pricing, Features, Downloads, Blog, Marketplace, Contact, Sign in)
  partials/             head, header (with the full-screen phone menu), footer (with the phone's sticky button), plans, biz (business-type template)
  data/business-types.json   the six business-type pages (Restaurant, Café, Bar, Bakery, Cloud kitchen, Quick service): one entry each
  css/00-tokens.css     colours, type scale, spacing: the design system (edit here first)
  css/10-base.css       resets, focus ring, reduced motion
  css/20-buttons.css    the two button kinds
  css/30-header.css     header and phone menu
  css/40-hero.css       hero + the four slide colour themes
  css/50-machine.css    the 3D billing machine and the printed bill
  css/60-sections.css   "four jobs" cards, the numbers band, FAQ
  css/70-pricing.css    plans (same prices as claude/PLANS-2026-11.md)
  css/80-footer.css     footer
  css/90-pages.css      inner pages: page hero, tables, downloads, blog, contact form, sign-in tabs
  ts/money.ts           paise-only money and GST (5% = 2.5% CGST + 2.5% SGST), lakh formatting
  ts/slides.ts          the four hero slides (words and sample bills)
  ts/receipt.ts         draws the bill with textContent only (no innerHTML)
  ts/motion.ts          reduced-motion aware counting
  ts/hero.ts            slide picker: auto-turn, pause, keyboard, screen-reader announcements
  ts/nav.ts             phone menu
  ts/faq.ts             questions: one answer open at a time
  ts/forms.ts           contact form: plain-word checks, cleaned answers, opens WhatsApp
  ts/filters.ts         blog topic buttons
  ts/tabs.ts            sign-in tabs
  ts/main.ts            starts each part separately so one fault never blanks the page
```

Build: `node tools/build-v3.mjs` (TypeScript strict → `web/site/assets/v3/js`, CSS joined → `web/site/assets/v3/kiro.css`,
pages assembled into `web/site/*.html` with version stamps). CI runs `node tools/build-v3.mjs --check`.

Rules: no inline scripts or styles on any page (it runs under a strict Content-Security-Policy, see netlify.toml),
all text in the HTML (works without JavaScript, readable by search engines), every colour pair WCAG AA.
