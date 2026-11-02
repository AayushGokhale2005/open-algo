---
name: Open Algo
description: Familiar dark video discovery with transparent recommendation controls.
colors:
  background: "#0c0c0c"
  surface: "#171717"
  raised: "#222"
  hover: "#292929"
  text: "#f3f3f3"
  muted: "#aaa"
  subtle: "#8d8d8d"
  line: "#2c2c2c"
  accent: "#b8cfb8"
  inverse: "#111"
  glass-chrome: "rgb(15 15 15 / 76%)"
  glass-floating: "rgb(29 29 29 / 88%)"
  glass-control: "rgb(255 255 255 / 7%)"
  glass-highlight: "rgb(255 255 255 / 9%)"
  glass-edge: "rgb(255 255 255 / 13%)"
typography:
  headline:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.035em"
  title:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    letterSpacing: "-0.02em"
  video-title:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "14px"
    fontWeight: 620
    lineHeight: 1.35
  body:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "12px"
    fontWeight: 550
  resource-title:
    fontFamily: "Inter Variable, Inter, sans-serif"
    fontSize: "17px"
    fontWeight: 620
    lineHeight: 1.45
  text-cover:
    fontFamily: "Georgia, serif"
    fontSize: "16px"
    lineHeight: 1.5
  article-body:
    fontFamily: "Georgia, serif"
    fontSize: "20px"
    lineHeight: 1.85
rounded:
  badge: "4px"
  preset: "5px"
  control: "6px"
  navigation: "7px"
  thumbnail: "8px"
  pill: "22px"
  search: "28px"
spacing:
  compact: "8px"
  control: "12px"
  regular: "16px"
  section: "20px"
  panel: "30px"
components:
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.inverse}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.inverse}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "11px 12px"
  topic-pill:
    backgroundColor: "{colors.glass-control}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    padding: "8px 19px"
  topic-pill-selected:
    backgroundColor: "{colors.text}"
    textColor: "{colors.inverse}"
  navigation-active:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.navigation}"
    padding: "9px 15px"
  glass-navigation:
    backgroundColor: "{colors.glass-chrome}"
    textColor: "{colors.text}"
  glass-floating:
    backgroundColor: "{colors.glass-floating}"
    textColor: "{colors.text}"
  resource-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.navigation}"
    padding: "18px"
  text-cover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.muted}"
    typography: "{typography.text-cover}"
    padding: "18px"
  thumbnail:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.thumbnail}"
---

# Design System: Open Algo

## Overview

**Creative North Star: "Familiar video discovery, transparent controls"**

Visual authority is the user's dark YouTube-like reference, supplied November 1, 2026: near-black surfaces, fixed navigation, centered search, topic pills, and a compact thumbnail grid. This is a record of the implemented system, preserving that authority without adding a new visual concept.

Discovery is content-first. Precise research controls and grounded recommendation explanations sit within a familiar browsing shell. The primary surface mode is Operate: changing algorithm controls previews ranking immediately while the authoritative ranking syncs, updating a finite resource grid. Home explicitly recommends videos only. Articles and courses extend the same shell with publisher-image or text-excerpt preview covers; papers and repositories use text-first surfaces. Articles open an in-app reading surface for public publisher text.

**Key Characteristics:**
- Dense, familiar video browsing.
- Solid content surfaces, frosted browsing chrome, and restrained algorithm-state accent.
- Locally packaged Inter Variable and compact metadata.
- Visible focus states and explicit loading, error, and empty states.

## Colors

The default dark palette uses neutral tonal layers; the muted green accent identifies algorithm state, selected data, and focus. The user-requested glass extension adds translucent neutral chrome, floating surfaces, fine control highlights, and quiet edges using the frontmatter glass tokens. These adapt through the existing light theme without introducing another theme.

### Primary
- **Algorithm green** (`accent`): sliders, numerical outputs, selected graph nodes, saved state, and focus outlines.

### Neutral
- **Near-black canvas** (`background`): page shell and side panels.
- **Surface charcoal** (`surface`): fields, thumbnail fallbacks, and subdued containers.
- **Selected charcoal** (`raised`): selected navigation, unselected topic pills, and menus.
- **Hover charcoal** (`hover`): interactive hover surfaces.
- **Primary text** (`text`): readable content and filled primary controls.
- **Secondary text** (`muted`) and **tertiary text** (`subtle`): metadata and supporting explanations.
- **Quiet rule** (`line`): separators and control borders.
- **Inverse ink** (`inverse`): text on primary buttons and selected pills.

**The Restrained Accent Rule.** Reserve the green accent for meaningful algorithm, selection, focus, and compact resource-type labels; content imagery supplies the visual variety.

Light mode preserves geometry and swaps the same CSS variables under `data-theme='light'`. Its exact color assignments are recorded in the sidecar theme extension; default frontmatter tokens describe dark mode.

## Typography

Inter Variable is locally packaged, with Inter and sans-serif fallbacks. Compact type supports browsing rather than promotional headlines. The header uses the user-supplied raster logo lettering rather than a typeset Inter wordmark; preserve its artwork instead of recreating it with font styling.

The frontmatter records the default headline, section title, video title, body, and label roles. Creator names use regular text (12px); metadata uses smaller text (11px), with tabular numerals for numerical evidence. Page descriptions are constrained to readable lines (65ch). Paragraphs use a more open line height (1.65).

The intentional reading extension uses Georgia with a serif fallback for text-excerpt covers and article prose; surrounding navigation, metadata, and controls retain Inter. Text covers use the frontmatter text-cover role and article paragraphs use article-body, constrained to 72ch. At widths up to 600px, cover text reduces (13px), article prose reduces (18px, line height 1.8), and source metadata can wrap.

At phone widths, page headings reduce (26px), video titles reduce (12px), creator names reduce (10px), and metadata reduces (9px). At wide desktop widths, video titles increase (16px), creator names increase (13px), and metadata increases (12px).

## Layout

The desktop shell has a fixed topbar (82px) and fixed sidebar (228px); main content starts below them with asymmetric compact gutters. Search is centered, pill-shaped, and constrained to a maximum width (700px). The video grid has four equal columns, horizontal gaps (21px), and vertical gaps (28px). Thumbnails retain a video aspect ratio (16:9).

- At widths up to 1250px: sidebar narrows (205px), the video grid becomes three columns, and lab/sidebar spacing tightens.
- At widths up to 960px: sidebar becomes an icon rail (76px), topic navigation and sidebar labels hide, search grows within the header, and the lab notes stack below controls.
- At widths up to 700px: navigation becomes a toggleable drawer (230px) with a backdrop; search stays visible on its own row within the expanded topbar (128px). Main content begins lower (134px), and the video grid uses two columns with compact gaps (13px horizontal, 24px vertical). Settings and sliders stack into one column.
- At widths from 1800px: main gutters and video-grid gaps expand, alongside video metadata typography.

Topic strips and feed tabs scroll horizontally. Tables retain horizontal scrolling rather than squeezing evidence columns. Detail-panel width is constrained to the smaller of the viewport and a fixed maximum (520px).

Content-type navigation sticks below the topbar (82px desktop, 128px phone) and sits above the topic strip, with an underlined active link and a source selector aligned alongside it. At tablet widths this row can wrap; on phones the content links scroll across their own row and the source selector sits below. All content sections retain the existing grid columns and gaps; Home is filtered to videos. Resource cards use a minimum height (260px), with creator metadata pushed to the bottom. Phone resource cards keep two columns, reduce padding (13px), stack type and source labels, and hide creator avatars. Finite pagination follows the grid behind a quiet top rule; its count and controls stack on phones.

## Elevation & Depth

The interface combines solid, flat content with the user's requested frosted browsing chrome. Topbar, sidebar, and sticky content navigation use translucent chrome with backdrop blur (24px) and saturation (135%); at widths up to 700px the chrome blur reduces (18px). Thin highlights separate fixed navigation from the moving feed. Search, unselected topic pills, the profile control, and the source selector receive translucent control fill, quiet edges, and an inset highlight. Selected pills retain their existing inverse treatment.

Dropdowns, focus-managed panels, and toast messages use the floating glass surface with stronger backdrop blur (28px) and saturation (140%). Modal and phone-navigation backdrops dim the page and soften it with blur (3px). Content cards, publisher imagery, course details, and article reading canvases retain solid surfaces; content remains the visual focus.

### Shadow Vocabulary
- **Floating menu:** `var(--glass-shadow)` plus an inset top highlight; the exact theme shadows are recorded in the sidecar.
- **Side panel:** `-16px 0 48px rgb(0 0 0 / 18%)`.
- **Toast:** `0 6px 35px #0007`.

**The Flat Content Rule.** Keep content and reading canvases solid and flat; reserve frosted depth for browsing chrome and temporary controls.

When backdrop filtering is unsupported, navigation uses the solid canvas and floating surfaces retain their solid fallback backgrounds. Reduced-transparency preferences remove backdrop filtering and use the solid canvas for chrome, dropdowns, panels, and toasts. Preserve existing focus, contrast, and reduced-motion behavior. Avoid ambient gradients or decoration beyond the user's scoped chrome request.

## Shapes

Small, gently rounded fields and buttons pair with more rounded search and topic controls. Thumbnails clip imagery to their corners; their radius tightens on phones (6px). Avatars, profile controls, and icon controls are circular. Most research sections use straight rules rather than enclosing cards.

## Components

### Buttons

Primary actions use primary text as a filled surface with inverse ink. Outline actions use the quiet rule border; ghost actions use muted text. All share compact padding, moderate corners, and medium weight (550). Hover changes color or background over a short interval (150ms). Disabled controls reduce opacity (0.4). Keyboard focus uses the accent outline (2px) with an offset (4px).

### Chips

Topic pills use translucent control fill with an inset highlight by default and invert to primary text with inverse ink when selected. Smaller presets use borders, muted text, and a selected raised surface. Selection is conveyed through contrast, not decorative glow.

### Cards / Containers

Video cards have no enclosing box. Real source thumbnails, two-line titles, creator identity, duration, and metadata carry hierarchy. The save control appears on hover or keyboard focus and remains visible on phones. Missing thumbnails use a neutral, labeled fallback. Never fabricate video imagery or catalog statistics.

Non-video resources use source-led cards with surface charcoal, compact corners (7px), and padding (18px). The type label uses the existing accent, with the source set in tertiary text. Titles allow three lines (17px, line height 1.45), followed by a muted three-line excerpt (12px). Creator, source, format, year when supplied, save action, and recommendation explanation retain the video-card vocabulary. On phones titles reduce (13px), excerpts reduce (10px) and allow four lines. Papers and repositories omit thumbnails rather than inventing imagery. Every article and course instead includes a linked preview cover: publisher imagery when supplied and loadable, otherwise an honest text-excerpt cover in Georgia. Covers retain a video aspect ratio (16:9), hover-charcoal fallback, compact top corners, and a small Preview label on the canvas color. Native expandable Preview details reveal the source overview and a Read in Open Algo or View course details link. Article titles and covers open the in-app reader. At widths up to 600px, text covers use two lines and reduced padding (13px); source-led card geometry otherwise follows the existing phone layout.

### Inputs / Fields

Fields use a surface background, quiet border, compact padding, and control corners. Search is a wider pill with an internal icon and a focus-within border change. Sliders and checkboxes use native controls with the accent color. Visible labels and accessible names accompany controls.

### Brand header

The header home link uses the user-supplied Open Algo logo with its background removed, stored at `frontend/public/brand/open-algo-transparent.png`. Separate cropped views of the same transparent artwork preserve the red-and-white symbol and the original lettering. Only the lettering is inverted for dark mode; light mode displays its original black. The symbol remains unchanged in both themes. This asset-specific red is brand artwork, not a new interface accent.

Keep a compact gap (5px) between symbol and lettering. Desktop widths are (47px) and (130px); at widths up to 960px they reduce to (37px) and (103px), then at widths up to 600px to (35px) and (95px). Height scales proportionally. The home link carries the accessible name Open Algo home; both artwork views are decorative within it. Retain the existing centered search and responsive navigation shell.

### Navigation

Desktop navigation pairs icons and labels, with raised charcoal and medium weight for the active route. Tablet navigation becomes an icon rail. Phone navigation uses a menu toggle, backdrop, and Escape dismissal; it remains distinct from the focus-managed Radix detail panels.

Articles and Courses also appear in the sidebar. The content navigation offers Home, Videos, Articles, Courses, Papers, and Repositories; active content links use primary text with a thin underline (2px). The labeled native source selector offers All sources and providers available for the selected content type, using the existing field treatment.

### Algorithm and explanation panels

Right-side panels use Radix Dialog focus management, a dim and softly blurred overlay, a floating glass surface, scrollable content, a visible close control, and descriptive titles. Sliders expose numerical outputs; evidence bars and source links explain contributions and uncertainty. Reduced-motion preferences disable animations and transitions.

### Resource details and article reader

Courses and other resources that do not use the YouTube player show a flat source surface with type, provider, title, concise access guidance, and a primary external-link action. Courses direct learners to original lessons and materials. The source surface uses thumbnail corners, padding (35px), and a title constrained to 28ch; phone padding reduces (22px) and title size reduces (23px). Existing save, feedback, and explanation controls remain available.

Articles open inside Open Algo. The reader retains the dark shell, source identity, title, and feedback controls; an optional publisher cover precedes a ruled public-feed disclosure. Publisher RSS text is displayed as escaped paragraphs in Georgia with generous line spacing, a maximum measure (72ch), and wrapping for long strings. The disclosure explains that the publisher may supply an excerpt and subscriber-only text remains at the original site. If the local reading limit is reached, an additional notice explains truncation. An underlined Open original article link preserves access to the publisher. Reader content is centered with generous vertical margins (40px above, 60px below); at widths up to 600px the margins tighten (25px above, 40px below). The reader keeps solid surfaces within the frosted browsing shell.

### Source discovery status

Settings lists automatic sources in compact ruled rows with source kind, imported item count, updating or unavailable status, and YouTube API key presence. Supporting copy explains hourly publisher refresh and bounded YouTube searches every six hours with a shared daily limit. Use existing muted captions and status typography for this operational evidence.

### Ranking status and pagination

A quiet status row above the grid announces live preview, ranking sync, catalog counts, and discovery refresh without replacing the content with a new visual mode. It uses tertiary text (11px), an underlined refresh action, and a polite live region. The finite feed shows the displayed range and total below the grid, with outline Previous and Next discoveries actions. Disable unavailable directions and controls while fetching. Saved resources show their count without paging controls.

### Knowledge graph

Concept nodes use compact bordered surfaces (184px wide), with accent borders for selection. Columns are spaced to leave room for concise edge labels (260px). The graph uses “prereq.” with an explanatory legend; selected relationship details spell out the full relationship type and show provenance and confidence. Suggested prerequisites remain explicitly qualified.

## Do's and Don'ts

### Do:
- **Do** preserve the user's fixed-navigation, centered-search, compact-grid reference.
- **Do** use real source imagery and explicit metadata uncertainty.
- **Do** keep search available across viewport widths.
- **Do** retain keyboard focus, reduced-motion support, and finite-feed states.
- **Do** expose ranking evidence in contextual panels and Algorithm Lab.

### Don't:
- **Don't** introduce ambient gradients, glass content cards, or a marketing hero into discovery.
- **Don't** add fabricated metrics, thumbnails, endorsements, or a demonstration feed.
- **Don't** use decorative accent treatments that compete with content imagery.
