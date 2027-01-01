# agenticspiros.com

Static personal site for Spiros Raptis, live at
[agenticspiros.com](https://agenticspiros.com).

Current release: `v20.9.3`.

Version 20.9.3 points the Fleetlight links at `spirosrap/fleetlight`, which now holds
the Linux, Mac, Android and iPhone apps in `linux/`, `macos/`, `android/` and `ios/`,
in all nine languages. Commit links keep their commits. The separate app
repositories are gone.

Version 20.9.2 points the Folio links at `spirosrap/folio`, which now holds
the Mac, Android and iPhone apps in `macos/`, `android/` and `ios/`, in all nine
languages. The separate app repositories are gone.

Version 20.9.1 adds Living Harbour and the homepage image fallback to
“What’s changed” in all nine languages. The four newest headlines remain
visible. The ARIADNE tiling and Fleetlight backup notes are in Earlier work.
The stars stay fixed when the pointer moves. Only the larger stars vary
slightly in brightness, and only when motion is enabled.

Version 20.9.0 brings Living Harbour to all nine homepages. The daylight
and dusk illustrations double as theme controls. The hover shade and hit
area follow the visible sun, clear of the White Tower and the ridge.
Reflections reuse a strip of the current image and pause out of view.
No additional image, font or library downloads are needed.

On desktop, the Contact plane flies once when the section comes into view
by scrolling or by link. Reduced motion keeps the scene and planes still.
The header theme control remains available independently of the artwork.

Version 20.8.6 starts a same-theme backup after 300 ms instead of 450 ms
on phones up to 480 CSS pixels and desktops up to 1440 when the browser
reports at least 5 Mbps, at most 150 ms RTT and a positive document
request-to-first-byte time of at most 200 ms. The original can still win.
This can add a request on a borderline delay or show a lower-resolution
image when the backup wins.

When responsive selection already calls for the smallest file, recovery
uses the next size up instead of requesting the stalled file again.
It waits a full second before spending those extra bytes, but explicit
errors still trigger immediate recovery. Data Saver and constrained
connections using the single lightweight image do not race a second file.

Version 20.8.5 restores the four newest headlines in “What’s changed” on
all nine homepages. Keep later additions to four visible entries by moving
older notes into “Earlier work” with their IDs, dates and links intact.

Version 20.8.4 updates “What’s changed” through 28 December in all nine
languages. The new notes cover CHIMERA voices, the unresolved Agora XV 21
reading, the marked ARIADNE tiling model, the Fleetlight backup example,
Fleetlight for Linux 0.19.0, the waterfront design and Folio 19.0.
The December 21 entries remain under Earlier work. The Folio and Fleetlight
histories use the same notes as their localized homepages.

Version 20.8.3 replaces the room-rate example in Process across all nine
languages. The paid offer covers diagnosis and a targeted repair for one
recurring workflow, with acceptance checks and handover. Ongoing support
is optional and agreed separately.

The nightly backup is a [Fleetlight for Linux test case](https://github.com/spirosrap/fleetlight/blob/0f146f3cedfdaf60069aaad0b1ddceaf2ae19de0/tests/test_jobs.py#L97-L143),
not a client incident. Its two failures and `rsync: connection refused` come
from the fixture. [Alert timing](https://github.com/spirosrap/fleetlight/blob/0f146f3cedfdaf60069aaad0b1ddceaf2ae19de0/fleetlight/monitor.py#L372-L426)
and [retry handling](https://github.com/spirosrap/fleetlight/blob/0f146f3cedfdaf60069aaad0b1ddceaf2ae19de0/fleetlight/jobs.py#L216-L239)
explain why a quiet alert isn't proof of recovery. Check the same job's
[completed result and end time](https://github.com/spirosrap/fleetlight/blob/0f146f3cedfdaf60069aaad0b1ddceaf2ae19de0/fleetlight/probe.py#L612-L648).
Verifying the files requires a separate restore test.

Version 20.8.2 animates the paper plane once along its dotted trail in
the hero and on direct navigation to Contact where the plane is visible.
The existing illustration stays still with reduced motion.

Version 20.8.1 gives the call-to-action buttons asymmetric corners and
echoes the harbor mark on primary and header actions. The details use
the shared stylesheet and existing icons, with no new asset requests.

Version 20.8.0 highlights dashboard design and shows the three featured app
interfaces before their captions in all nine languages. On an ordinary
homepage visit, visible covers wait for the waterfront image, a scroll or
1.5 seconds, whichever comes first. Existing artwork, responsive image
selection, recovery and system fonts are retained.

Version 20.7.43 updates both independent research summaries and permanent
project index entries in all nine languages. The Du–Shen–Wang v0.6.0
formal theorem was independently replayed (2,224 source modules, 24
supplemental modules, exported kernel check, no nonstandard axioms). The
reported Lemma 3.2 issue was acknowledged and corrected by the authors.
The epigraphy project documents 2,616 investigations and 102 scripts;
the Delphi restoration is a confirmed rediscovery of Wendel’s published
reading, leaving ten tentative loci and two possible catalogue corrections.
Links identify the verification record, author response and Delphi case.
No theorem authorship or novel decipherment is claimed. Fleetlight’s latest
Linux 0.18.0, Android 1.21.0 and iPhone 1.2.0 source updates are also
documented: persistent-problem alerts, connection retries and brief
incident history.

Version 20.7.42 adds two visible research updates and two permanent research
project links across all nine localized homepages: AI-assisted Greek epigraphy
(816 documented investigations, eight unverified candidate readings and one
potential catalogue correction) and the finite-field prime-pair proof audit
(machine-checked restricted steps, a separate unverified 6,561 draft, and
the unresolved full count). No new mathematical or epigraphic discovery
is claimed. Existing services, product releases and site navigation remain.

Version 20.7.41 builds the illustration preload from the shared artwork
names and widths instead of repeating ten URLs in the head. The shorter
script can run sooner when the HTML arrives in small chunks. It uses
media queries for the screen thresholds without reading layout width.
Keep the paths, widths and sizes in sync with both picture templates.
The accompanying Apache change extends browser caching to 20 minutes
for the nine homepages only. It must be applied separately on the VPS.

Version 20.7.40 starts with the lighter hero when the document's first byte
takes at least one second from fetch start. This applies through 480 CSS
pixels on phones and 1440 on desktop. The smaller image trades resolution
for fewer bytes. A failed request can switch to the regular image immediately;
a pending request gets one second before the alternate starts. Existing
Data Saver and constrained-network choices take precedence.

After a successful small image on a delayed start or recovery, a two-minute
hint in session storage lets the same tab reuse it across languages. The hint
is scoped to the theme and screen type, does not renew on ordinary cache hits
and is optional if storage is blocked. Nothing in the page can repair a
connection that times out before HTML arrives.

Version 20.7.39 updates Folio 18.1 and Fleetlight for Linux 0.17.0,
links both Folio phone apps, and adds Interview Scope and Window Drag
to the project index in all nine languages. Four December 21 notes
appear in What's changed. Earlier work includes three new December 19
entries and retains the previous timeline.

Version 20.7.38 uses the smaller illustration on connections reporting
up to 4 Mbps and at least 150 ms round-trip time, up to 480 CSS pixels
on phones and 1440 on desktop. Wider screens keep their normal candidates;
the existing Data Saver, slow network and 2 Mbps rules still apply.
This trades some image detail for fewer bytes. If the preferred preload
fails before the hero arrives, a visible, online page without a fragment
can preload the smaller same-theme image while HTML is still in flight.
The packaged homepages also omit tag indentation while keeping line breaks.

Version 20.7.37 starts the desktop illustration preload in the same
early script as mobile. The browser selects one image for the saved
theme, viewport and data-saving settings before parsing the picture
templates. Those templates now sit with the hero, where picture
insertion and recovery still run together. The recovery timer still
counts from the preload. When changing the artwork, keep both sets
of preload candidates and sizes in sync with the templates.

Version 20.7.36 packages picture insertion and recovery in one inline
script before the heading. The preload and fallback deadlines are
unchanged. In supporting browsers, pausing on another language with
the keyboard for 250 ms also hints that one destination. The new
hint skips hidden tabs, offline visits,
Data Saver and reported slow connections. It does not affect the
initial connection to the site.

Version 20.7.35 starts the mobile illustration preload immediately after
the viewport declaration, before the two picture templates. The preload
uses the saved theme and the existing data-saving limits. Tests check
that its candidates match the pictures and the browser fetches just
the chosen image. Desktop still reads its candidates from the picture.

Version 20.7.34 starts the smaller hero image after 450 ms on connections
reporting at least 5 Mbps and at most 150 ms round-trip time. Other
connections retain the previous deadlines. An explicit error still starts
recovery immediately. If the smaller request also fails, it can retry once
after 400 ms. Recovery waits for a visible tab and an online browser.
Data Saver and small-image visits do not request an extra image.
These safeguards only work after the homepage script has arrived.

Version 20.7.33 adds a paid workflow review after the four Process steps
on all nine homepages. Each offer links to the same page's contact
section. The room-rate report remains an example with synthetic data.

Version 20.7.32 also uses the smaller illustration when the browser
reports an effective connection of 3G or slower. The packaged homepage
starts watching the picture as soon as it is inserted. The recovery
deadline is measured from preload: 600 ms for connections reporting
over 2 Mbps and a round trip of at most 200 ms, otherwise one second.
Small-image and Data Saver visits still make no extra request. This
cannot recover a connection that stalls before the HTML arrives.

Version 20.7.31 lets supporting browsers start fetching the localized
homepage when someone presses a link back from a case study. This
conservative prefetch hint applies only to the homepage and its sections,
not to project previews or external links. It does not change a first visit.

Version 20.7.30 uses the existing smaller hero illustrations when the
browser reports a positive downlink of up to 2 Mbps or Data Saver is on.
Faster or unknown connections retain the usual responsive image choices.
When a larger hero image fails, the page tries the smaller same-theme
image immediately. If the larger image stalls, the fallback starts after
one second and replaces the original only if it finishes first.

Version 20.7.29 selects a smaller illustration in both themes when the
browser reports Data Saver or a connection speed above zero and up to
1 Mbps. Other visitors keep the usual image sizes. The clock starts after
the page loads or after 500 ms if loading stalls. The desktop menu no
longer shifts as its final link arrives.

Version 20.7.28 adds seven entries for 16 December in all nine languages.
Four appear in What's changed and three under Earlier work. The Folio
case study now covers 17.3, including how it displays dollar and euro
returns and when the Mac app checks for ledger updates.

Version 20.7.27 uses installed fonts on desktop as well as mobile across
all nine languages. This removes two font requests on seven desktop
versions, so a stalled font download can no longer delay page completion.
Korean and Chinese already used installed fonts at every width.

Version 20.7.26 tries a smaller illustration after 1.5 seconds if the
original has not finished loading on mobile or desktop, even when the
browser already knows its dimensions. The smaller image replaces the
original only if it loads first. Offscreen project covers no longer start
downloading just below the desktop viewport.

Version 20.7.25 refreshes the 36 public page URLs on Cloudflare after
deployment and verifies the responses visitors receive without a cache bypass.

Version 20.7.24 extends device fonts to English, Greek, Italian and
Japanese on screens up to 760 CSS pixels wide. All nine languages now
avoid mobile web font requests on the home and project pages. Desktop
typography is unchanged.

Version 20.7.23 uses device fonts on French, Spanish and German pages up
through 760 CSS pixels, avoiding two mobile font requests in French and
Spanish and three in German. Wider screens keep the existing typography.

Version 20.7.22 tries a smaller illustration from the same theme if the
mobile hero is still blank after three seconds. The fallback only replaces
the original if it loads first, and is skipped when Save-Data is enabled.

Version 20.7.21 adds the Italian Coach image case study to Services in all
nine languages. Links from project pages now leave enough space below the
sticky header to show the full service heading, even on narrow screens.

Version 20.7.20 improves the contrast and weight of the ChatGPT link in
both themes. Project labels, captions and contact notes are easier to read,
and secondary links have clearer hover and keyboard focus states.

Version 20.7.19 explains the problem, solution and result for each featured
project in all nine languages. It adds a room-rate report with synthetic
data, shows examples beside each service and clarifies what to expect after
first contact. Browser QA and release notes stay available on expansion.

Version 20.7.18 improves the size, contrast and spacing of secondary text
in both themes. The mobile header now follows the visible Tab order, and
keyboard focus stays in view when navigating backwards or resizing the page.

Version 20.7.17 keeps the selected section and keyboard focus in place
when a visitor follows a link immediately after closing a project preview.
Closing the preview without navigating still returns focus to its card.

Version 20.7.16 clarifies the project enquiry and makes project links
and supporting text easier to read across all nine languages. Services
opens with four choices, Process follows a numbered sequence, and Latest
expands the first story by default. The release also improves dialog
focus, text selection and mobile return-to-top navigation, defers offscreen
previews during font swaps and trims embedded CSS and JavaScript.

Version 20.7.15 keeps the Greek heading and body fonts on desktop but
uses system fonts for Latin text and punctuation, saving two downloads.
English mobile now uses the same system monospace font as desktop for
the clock and small labels, saving one download.

Version 20.7.14 updates the timeline in all nine languages with four
entries for 15 December: fewer downloads, Brotli compression, readability
and reduced motion, and the browser tests alongside the featured apps.

Version 20.7.13 extends native fonts to Korean desktop and omits unused
web font definitions from Korean and Chinese pages. French mobile uses
the device's monospace font for small labels and waits to load offscreen
project previews until they enter view or scrolling begins.

Version 20.7.12 uses the device's monospace font for the English clock
and small labels on screens at least 761 px wide. This saves one 4,480-byte
font download. English mobile, heading and body fonts are unchanged.

Version 20.7.11 uses the device's monospace font for the Italian clock
and labels on desktop. Chinese mobile pages now use the same local fonts
as desktop, and the homepage waits until project screenshots enter the
viewport before loading them on mobile.

Version 20.7.10 defers offscreen project screenshots on the Korean
mobile homepage until they enter view or scrolling begins. Screenshots
already in view still load immediately.

Version 20.7.9 skips web font downloads on Chinese pages and uses the
device's monospace font for German and French labels and clocks on
screens at least 761 px wide. Smaller screens keep their existing fonts.

Version 20.7.8 uses the device's monospace font for the clock and small
labels on Spanish pages and on Italian pages up to 760 px wide. This
saves one font request without changing heading or body fonts.

Version 20.7.7 limits in-page scroll animations to 200 ms across all nine
languages. Section links and Back to top jump instantly when reduced motion
is enabled. Touch, wheel and keyboard input can interrupt the animation.

Version 20.7.6 makes supporting text in Process and Latest larger and
increases contrast in both themes across all nine languages. Process now
uses one column on phones, and Latest gives translated dates more room.

Version 20.7.5 adds a short benefit to the Folio, Fleetlight and Plex Open
cards in all nine languages. Each link exposes the benefit to screen readers,
and the screenshots stay aligned when translated labels wrap.

Version 20.7.4 presents the browser QA sample alongside the three featured
apps on all nine homepages. Its coverage matrix shows the 252 combinations
of page, screen width and language, with links to the PDF and source.

Version 20.7.3 adds a browser QA work sample under Selected work on all
nine homepages. The PDF describes the v20.7.2 Playwright coverage and
execution steps; it does not claim a passing run.

Version 20.7.2 makes email the primary contact button in all nine
languages. The address remains visible for copying, with X and GitHub
available as secondary options.

Version 20.7.1 makes each mobile menu link fill its entire row and
enlarges small labels, captions and controls across all nine languages.
Browser checks now verify that both edges of the Services row reach
the section below the sticky header, including on repeat visits.

Version 20.7.0 introduces Python automation and API integration across
all nine homepages. A sample booking rate comparison walks through
business rules, a read-only report, testing and handover. The primary
action leads to a direct conversation in Greek or English. The service
links, project gallery and contact methods remain available.

Version 20.6.4 updates the 14 December timeline in all nine languages.
Four new entries cover first-page rendering, translation switching,
Cloudflare redirects and localized service examples. The previous
entries remain under Earlier work.

Version 20.6.3 reserves space for the Athens clock and initializes its
time zone formatter during browser idle time. Desktop and tablet browsers
can now skip layout of distant homepage sections as on mobile. Estimated
section sizes follow the grid breakpoints. Anchor links and print still
use the full layout. On Korean mobile pages, native fonts now handle the
Latin labels and numbers alongside Hangul, avoiding two font downloads.

Version 20.6.2 adds document prefetch hints to the packaged pages. On
hover or touch, supporting browsers can start fetching a translation of
the current homepage or case study before navigation. Only links to other
languages in the language menu qualify. The hints do not change the first
connection to the site. Other browsers follow the same links normally.

Version 20.6.1 lets mobile browsers skip layout of the sections after
the project highlights until they approach the viewport. The full text
stays in the original HTML. Anchor navigation and print use the complete
layout, and browsers without support keep the previous rendering path.

Version 20.6.0 links each service to a relevant example in the same
language, with a direct route back from each case study. The build uses
the four visible service headings and descriptions for the profile's
structured data. Keep each service anchor on the paragraph inside the
disclosure so a direct link opens it without JavaScript.

The header, clock, footer and archived homepage notes use
[`data-nosnippet`](https://developers.google.com/search/docs/appearance/snippet).
The latest updates and full project histories remain eligible for snippets.

Version 20.5.0 gives each project preview a link to the full case study
in the current language. A regular click still opens the quick view.
All nine profiles link to their three case studies in structured data.
Project pages pair the name with a descriptive heading and answer a
practical question about Folio, Fleetlight or Plex Open. The Plex Open
pages now cover offline playback on iPhone and iPad as well as Android.

Version 20.4.4 embeds the active language flag in each built page, saving
one request on a cold visit. The other flags still load on demand.

Version 20.4.3 starts the selected waterfront image preload just after the
viewport declaration on all nine homepages. The profile JSON-LD now
sits between the main content and the footer.

Version 20.4.2 trims the shared Latin and Greek web fonts across all nine
languages. The smaller files include the letters and symbols in use on the
site. Each font has a separate, non-overlapping range for less common
characters, served on demand from the original files.

Version 20.4.1 includes Spanish accents in the shared Waterfront Sans,
Mono and Serif subsets. Together they remain under 35 KiB. Opening the
language menu no longer loads a full font just for the ñ in Español.

Version 20.4.0 adds Spanish at `/es/` and Simplified Chinese at `/zh/`,
including project pages, release notes, accessibility labels and search metadata.
All nine languages share the same menu order and link to the equivalent page.

Version 20.3.0 adds seven notes across all seven languages covering the
CHIMERA and Italian Coach downloads, the move to a new VPS, scheduled
jobs on Fleetlight for Android, Plex Open for iOS, Italian Coach accounts
and the new project pages. Only the four most recent notes are expanded.

Version 20.2.1 links directly to the [Italian Coach web app](https://agenticspiros.com/italian-coach/)
from the project index in all seven languages, alongside the source link.

Version 20.2.0 gives Folio, Fleetlight and Plex Open permanent pages at
`/folio/`, `/fleetlight/` and `/plex-open/` in each of the seven languages.
The homepage still has quick views. The full pages add engineering notes
and group release history by project. Each has its own search title,
description, preview image, canonical URL, language alternatives and
breadcrumb data. The sitemap covers all 36 pages and their project images.

The packager builds each project from its translated case study and
matching timeline entries. Keep the project articles, notes and language
menu XML-compatible (escape ampersands and self-close image tags).
Edit the additional project copy in `scripts/project-copy.json` and
the shared page template in `scripts/project.html`. When changing
screenshots, update the corresponding image URLs in `sitemap.xml`.

Version 20.1.1 uses smaller AVIF panoramas and project previews. The
preload reads the same image candidates as the selected theme, including
two phone sizes. The no-script view also uses responsive AVIF with WebP
fallbacks. Project details reuse preview images where the resolution fits
and offer a larger AVIF otherwise. The original full-size links remain.
Waterfront Greek is a subset of IBM Plex Sans Greek with the original
character coverage and a weight range of 400 to 700.

Version 20.1.0 refreshes Plex Open in all seven languages. The desktop
library, phone library and sign-in screen were captured from Plex Open Web
0.26.2 (2043149) with the original fictional demo posters and local API
fixtures. The episode guide is a native Android 0.23.0 screenshot (c073d31)
without personal playback history. Full-size images open on demand.
Seven notes cover the Plex Open releases, Fleetlight updates and portfolio
changes on 10-12 December. The four latest notes stay visible by default.

Version 20.0.3 adds a sitemap, localized search titles and descriptions,
and profile data connecting all seven translations to one engineer and
the four services shown on each page. The portfolio's www and explicit
index.html URLs redirect to the canonical language directories.

Version 20.0.2 revises the copy in all seven languages, including search
and social descriptions. It explains how clients work with Spiros and
uses Folio and Fleetlight to illustrate his approach to building software.

Version 20.0.1 gives the chosen panorama priority over fonts. The smaller
Waterfront files cover the Latin text in all seven languages and total under
35 KiB. The original files cover less common characters on demand. Greek
fonts are unchanged. The gallery requests visible screenshots first and
lets native lazy loading take over on scroll. The clock updates once a
minute while the tab is visible.

Version 20 pairs the dusk waterfront with a daylight illustration. The theme
switch stores the choice locally across languages; only the chosen panorama
is preloaded. With JavaScript disabled, the dusk artwork, navigation and
inline project descriptions remain available. The gallery uses the Folio,
Fleetlight and Plex Open app marks and the original demo screenshots.

Version 19.0.1 makes the mobile menu and project gallery interactive as
soon as their markup is parsed, without waiting for a separate script request.

Version 19 introduces an evening panorama of the Thessaloniki waterfront,
local time in Greece, and a gallery with keyboard navigation between case
studies. The services use native disclosures. The new responsive artwork
retains the AVIF and WebP delivery paths.

Version 18.0.2 preloads the matching waterfront illustration and adds
360-pixel previews for smaller display slots. The Waterfront web fonts are
Latin subsets of IBM Plex Sans, IBM Plex Mono, and Source Serif 4; original
Greek fonts remain separate. Font licenses are under `assets/fonts/`.

The static source pages link a shared stylesheet and deferred script for local
preview. Before upload, `scripts/deploy.py` embeds the styles in the document
head and the script at the end of the body on all seven pages. Live verification
compares the published bytes with this packaged HTML, not the raw source files.

Version 18.0.1 uses responsive AVIF images with WebP fallbacks, lightweight
project thumbnails, and static Source Serif 4 fonts at weight 560. The
larger screenshots load when their case study opens. Use a new versioned
filename for CSS and JS changes, as well as for images and fonts.

Version 18 introduces a Thessaloniki waterfront illustration, highlights
selected projects before services, and adds keyboard-accessible project dialogs
and compact navigation across all seven languages. Without JavaScript, case
studies and navigation stay inline. The activity feed starts with four entries.
The project previews use real screenshots of Folio, Fleetlight and Plex Open
with fictional data. The Plex Open Web v0.26.2 library and film details were
captured using the public frontend, synthetic API responses and original demo
posters. No personal server or account was used.

Typography uses IBM Plex Sans, IBM Plex Mono and Source Serif 4. Icons come
from Lucide and Simple Icons. License notices are in `assets/`.

Version 17.8.1 adds a secondary link to the public ChatGPT Business Agent
under the main project buttons in all seven languages.

Version 17.8.0 adds the French portfolio at `/fr/` and its flag in the
header. English remains the default at `/`. The menu order is English,
Ελληνικά, Italiano, Deutsch, Français, 日本語, and 한국어.

Version 17.7.0 adds the German portfolio at `/de/` and the German flag
and label in the header language menu. English remains the default at `/`.

Version 17.6.0 adds the Korean portfolio at `/ko/` and the South Korean flag
and label in the header language menu. English remains the default at `/`.

Version 17.5.0 adds the Japanese portfolio at `/ja/` and the Japanese flag
and label in the header language menu. English remains the default at `/`.

Version 17.4.0 brings the content up to 9 December 2026 in all three
languages. The Folio case study shows Folio for Mac (`docs/folio-mac.png` in
`spirosrap/folio-macos`, a made-up portfolio) and links to the Mac app. The
Fleetlight case study counts four editions with Fleetlight for iPhone, names
Linux 0.16.4, and shows the Scheduled jobs page (`docs/screenshot-jobs.png` in
`spirosrap/fleetlight-linux`, fictional demo data). Five new recent-work notes
cover 6 to 9 December 2026, and the Fable Piano and CHIMERA notes move behind
the Earlier work disclosure. The project index gains Agent skills; the proof
strip, services, toolbox, and structured data now name iOS.

Version 17.3.0 adds an Italian portfolio at `/it/`. English remains the
default at `/`, and the header language menu shows English, Greek and Italian
with flag icons. The site serves its flag images locally. [Flagcdn](https://flagcdn.com/)

Version 17.2.0 adds a Greek portfolio at `/el/` and an ΕΛ / EN link in the
header. Both versions share the same styles, navigation, and images.

Version 17.1.2 replaces the pending Greek contact number with the US number
in the contact section, footer, and structured data.

Version 17.1.1 publishes direct phone and email links in the contact section
and footer, including the note that calls are answered by an AI assistant.

Version 17.1.0 brings Plex Open back as the third case study, with the copy
and the drawn playback visual it had up to 15.4.0, and removes its row from the
project index. The case studies now run Folio, Fleetlight, Plex Open.

Version 17.0.0 takes Kalathi Timon out of the hero and the case studies. Its
PosoKanei price catalogue was withdrawn on 7 December 2026, after the PosoKanei
team said the data cannot be redistributed through third-party apps. The site
keeps a dated note that links to the notice on kalathitimon.com and a "Retired"
row in the project index (`id="kalathi"`); the note about the 0.39.7 refresh
and the supermarket price feed pilot are gone. Folio leads the hero with a
light-theme overview and its case study names 17.0; both screenshots were
captured on 7 December 2026 from a separate demo instance on a fictional
ledger. Fleetlight names Linux 0.15.1. The social preview image is new
(`assets/site-v17-og.jpg`). Earlier Kalathi Timon screenshots remain under
`assets/` but the page no longer uses them.

Version 16.0.0 adds Folio (source in `spirosrap/folio`) as the third case
study. Its overview screenshot was captured on 4 December 2026 from a separate
demo instance running on a fictional ledger. Plex Open moves from the case
studies to the project index. The Fleetlight case study shows the Linux 0.12.0
Software page (`docs/screenshot-software.png` in `spirosrap/fleetlight-linux`,
fictional demo data), and Kalathi Timon names 0.39.7. Six recent-work notes
cover 22 November to 3 December 2026; the project index gains the supermarket
price feed pilot and Scale Journal. The social preview image is new
(`assets/site-v16-og.jpg`), and the hero image preload now names the image the
hero actually shows.

Version 15.4.0 adds the Fable Piano library (hosted under `/fable-piano/`,
source in `spirosrap/fable-piano`, built on kishida’s Fable Piano) to the
recent-work notes and the project index.

Version 15.3.0 adds the CHIMERA vocal band (hosted under `/chimera-song-mouth/`,
source in `spirosrap/chimera-song-mouth`) to the recent-work notes and the
project index.

Version 15.2.1 replaces the Kalathi Timon hero and phone images with captures
from 0.39.2 and removes a historical version number from the Fleetlight demo
screenshot caption. The Fleetlight screenshot remains a fictional demo capture;
the Linux card names the current 0.8.6 release separately.

Version 15.2 refreshes the site's product and activity copy through 6 November
2026. It covers Kalathi Timon 0.39.2, Fleetlight for Linux 0.8.6, and the new
WatchBridge project; it also removes outdated version badges from the macOS,
Android, and Plex Open editions.

Version 15.1 refreshed the Fleetlight overview screenshot (agent quota cards,
resource gauges and activity) with fictional demo data captured on 21 October
2026.

Version 15 repositions the site for prospective clients while keeping the
IBM Plex type system and green accent from version 14. The page now opens with
a value proposition, product screenshots, and a proof strip, then
continues with a services section, three case studies with facts, stack and
expandable release notes, a four-step process, a dated activity timeline, the
project index, and an about section with working principles and toolbox.

Featured versions: Fleetlight for Linux 0.19.0, Folio 19.0, Plex Open Web
0.26.2, Android 0.23.0 and iOS 1.2.0. The timeline covers work through
28 December 2026. Older entries sit behind a native disclosure.
Markets tooling stays explicitly labeled as earlier work.

The site uses installed fonts, responsive local images, and
shared CSS and JavaScript. Content, disclosures, and language links work
without JavaScript. There are no third-party runtime resources or analytics.

Content was checked on 9 December 2026 against repository commits, public
READMEs, the notice on kalathitimon.com, and the public CV. The activity summaries
exclude private host identities, infrastructure addresses, account details,
and review data.

## Local preview

Run a local HTTP server to preview all nine languages:

```bash
python3 -m http.server 4173
```

Open `http://127.0.0.1:4173/` for English, `/el/` for Greek, `/it/` for Italian,
`/de/` for German, `/fr/` for French, `/es/` for Spanish, `/ja/` for Japanese,
`/ko/` for Korean, or `/zh/` for Simplified Chinese.
Update all nine homepages when changing portfolio content or contact details.

## Source anchors

- GitHub profile: `https://github.com/spirosrap`
- X profile: `https://x.com/srdevb`
- GitHub profile README: `https://github.com/spirosrap/spirosrap`
- GitHub avatar: `assets/spirosrap-avatar.jpg`
- Generated concept: `assets/site-concept.png`

## Deployment shape

Pushes to `main` deploy automatically through `.github/workflows/deploy.yml`.
Pull requests run validation only, without hosting credentials. Manual reruns
are available from the **Deploy personal site** GitHub Actions workflow.

The GitHub production environment holds `PUBLISH_TARGET`, `PUBLISH_HOST_KEY`
and `PUBLISH_SSH_KEY`. Never commit their values. The workflow pins the SSH host key.
The server restricts the key to publishing portfolio files. It stages the entire
release and verifies the uploaded bytes against SHA-256 checksums before publishing
the English homepage last. Apache routing stays in server configuration. The
workflow then checks all 36 pages, release metadata, robots.txt and the sitemap
over HTTPS. Concurrent deployments are serialized.

`release.json` records the deployed commit and version. A failed verification
fails the workflow; check the Actions result rather than assuming a push is live.

Only allowlisted tracked files and the 27 generated project pages are uploaded.
Remote files are never recursively deleted, preserving unrelated hosted apps.
For rollback, revert the relevant site commit and push to `main`.
Keep `VERSION`, the HTML build versions and footers, and this release note consistent
when bumping releases; deployment does not silently create version commits.

### Edge cache policy

[`ops/portfolio-cache.conf`](ops/portfolio-cache.conf) is an Apache snippet,
not uploaded by the site workflow. It applies only to GET and HEAD for the
36 canonical HTML pages. It keeps the CDN policy at five minutes fresh
plus 15 minutes of stale-while-revalidate. Browser freshness is 20 minutes
for the nine homepages and six minutes for the 27 project pages.
The browser counts the response's `Age` at Cloudflare against its own
freshness limit. For example, a homepage served with `Age: 800` during a
refresh can be reused for about 400 seconds without checking the network.

This helps repeat visits, not a first connection. A Cloudflare purge does
not clear a visitor's browser cache. A previous homepage release may remain
fresh there for up to 20 minutes.

In the portfolio HTTPS vhost's `<Files "index.html">` block, keep the
default `Cache-Control` header and replace only the canonical page rules
with both conditional blocks from the snippet. Validate
Apache before a graceful reload. Purge the canonical URLs and confirm
both headers on normal GETs. Requests with `?deploy=<sha>` should retain
the one-minute default and no canonical CDN override.
Keep the GitHub `production` environment variable `CLOUDFLARE_ZONE_ID` and
secret `CLOUDFLARE_API_TOKEN` configured. Grant **Cache Purge** only for
`agenticspiros.com`. No Cloudflare credentials belong on the web server.

The workflow checks these settings before upload. After verifying the
published files using `?deploy=<sha>`, it runs `python3 -m scripts.purge_cache`
to purge the canonical pages below and byte-check ordinary GETs. This
excludes assets, demos and other hosts. A failed purge or verification fails
the workflow even though publication may already have succeeded. Correct
the failure and run the deployment workflow again on the latest `main`.

```sh
python3 -c 'from scripts.deploy import PUBLIC_PAGES, SITE; print(*(SITE + route for _, route in PUBLIC_PAGES.values()), sep="\n")'
```

To roll back the browser change, restore `public, max-age=360`
inside the homepage `<If>` block, leaving the CDN header and the vhost's
default header in place. Validate and reload Apache, then purge
the same URLs. Do not purge the entire zone.

Local checks: `python3 -m unittest discover -s tests -v` and
`python3 scripts/deploy.py --validate`.

For an optional browser check, run the following from the checkout with
Node.js and npm available. This keeps Playwright outside the site and
installs the matching Chromium headless shell.

```sh
qa_dir="$HOME/.cache/portfolio-qa"
npm install --prefix "$qa_dir" playwright@1.62.1
"$qa_dir/node_modules/.bin/playwright" install --only-shell chromium
NODE_PATH="$qa_dir/node_modules" node scripts/browser-qa.cjs
```

The check renders all 36 packaged pages at seven widths and tests the project
dialog, screenshots and language navigation. It serves files locally
and blocks external requests. Exit code 77 means the Codex macOS sandbox
blocked browser access. Run the check from a terminal with browser access.

The packaged site is static HTML/CSS. Use the output of
`scripts.deploy.collect()` for a complete build, including the generated
routes and links. Opening the source homepage directly previews only
the quick views, not the generated project pages.

No Node build, database, WordPress theme edits, or plugin changes are required.

Apache handles canonical URLs, text compression and caching in its site
configuration. The legacy `.htaccess` files remain in the checkout for reference.
The publisher omits both files. Changes to routing or headers need a matching
server configuration update.
