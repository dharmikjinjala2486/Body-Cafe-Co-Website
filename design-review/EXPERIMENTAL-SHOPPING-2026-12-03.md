# Experimental shopping improvements — 3 December 2026

Scope: Variant E Part 2 · Experimental (`part=6`). Content Focus and the frozen snapshot are unchanged. The original photographs, catalogue records, payments and ordering mode are unchanged.

## Loading speed

`deploy/build_experimental_images.py` creates 160, 480 and 800px WebP candidates where each is smaller in dimensions than the original. Sources are listed in `deploy/experimental-image-sources.json`; candidates and their embedded manifest are committed, so deployment needs no Pillow dependency. Unknown/new admin uploads fall back to their original URLs.

Experimental uses responsive candidates for gallery thumbnails, product pictures and supported bottle stills. One initially visible priority image remains eager; secondary/hidden and lower-page pictures use native lazy loading. Shop detail images are fetched on pointer/focus/touch intent. The existing gallery viewer uses original full-resolution files when opened.

Omega-3's seven thumbnail files total 46,692 bytes instead of 1,164,935 bytes (96% less). A local HTTP download test with a shared client-paced 50 KiB/s limit took 0.91s versus 22.76s for those payloads. This tests gallery bandwidth only, not page load time, mobile CPU or radio latency. All 63 selected source pictures total 5,291,983 bytes; their 160px candidates total 363,238 bytes. Original assets stay intact.

## Product comparison

The existing Shop disclosure now includes exact front-label benefits, formats, serving sizes, bottle sizes, duration, diet, bottle prices and daily prices. It shows a table on desktop, cards on phones, and an internally scrollable, keyboard-focusable table at intermediate widths. No selection recommends taking all seven. Prices come from the connected catalogue; daily cost uses label duration before multi-bottle savings.

## Product FAQs

All seven product pages have five native disclosures: bottle duration, directions, allergens, storage, delivery/returns. Label statements remain whole. Delivery wording is copied from the product page's existing policy disclosure. The original question form remains, alongside contact and comparison links. Comparison deep links open the drawer.

## Measurement

First-party events stay opt-in through Preferences. The existing API/event allowlist and database are reused; no backend deployment or migration is needed. Successful bag additions are tagged with the product ID; product redraws are deduplicated. Existing detailed Omega-3 gallery events are retained; the other product galleries gain thumbnail events. Experimental events carry an `e6:` detail prefix.

Checkout uses the existing `checkout_start` name for entry, and the existing `pdp_link` action name for fixed stages: details started, checkout submitted, payment reached, payment started, order confirmed. Customers → Page events gains an Experimental checkout table, with aggregate stage counts and a warning that these are consenting samples, not exact conversion rates or proof of individual abandonment.

Each stage counts once per tab journey, expiring after 30 minutes. The order reference stays in that tab to match a confirmation to the same checkout; it is never sent with analytics. Event payloads contain only name, normalized page and a fixed detail. There are no form values, search terms, addresses, payment details or order references in events. Tests use a stub API and storage; no real order/payment was submitted.

## Accessibility and search visibility

New controls have visible keyboard outlines and native disclosure semantics. Touch controls have minimum 44px targets; inputs have a minimum 16px font; reduced-motion users get no new transitions. Comparison headers retain table roles on phones. Decorative thumbnail images have empty alt text inside named buttons; content images retain their descriptions.

Every Experimental product has one Product/FAQ/Breadcrumb JSON-LD graph and a clean canonical product path, plus current Open Graph tags. Sample reviews are excluded from ratings; offers appear only when checkout is enabled. Metadata updates on SPA route changes. The site's preview `noindex,nofollow` remains: this work does not promote Experimental into an indexed production release. Search engines determine rich-result eligibility.

## Validation

- Syntax, `deploy/test_experimental.mjs`, `deploy/test_storefront_theme.mjs`, diff checks and connected build.
- Tests cover actual responsive candidate files, label FAQ text, analytics opt-in/revocation, product-view deduplication, checkout-stage deduplication and excluding order references from payloads.
- All seven product pages at 375px: five FAQs, one h1, no horizontal overflow, no images missing alt attributes, one structured-data graph and correct canonical.
- Comparison at 320px and 1440px: seven rows, nine columns, no page overflow. Keyboard Enter opens FAQ summaries with a visible outline. Sampled comparison text contrast ranges from 6.08:1 to 15.67:1.
- Browser confirms 160px thumbnails, responsive main pictures and original-resolution zoom.
- Part 5 check: no new FAQ markup or responsive Experimental image URLs. No browser warnings/errors on tested routes.
- Bandwidth-limited image payload test as described above. Actual mobile network/CPU and assistive-technology testing remain real-device checks; no full WCAG certification is claimed.
