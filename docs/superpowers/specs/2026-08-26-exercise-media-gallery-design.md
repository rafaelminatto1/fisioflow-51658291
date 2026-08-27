# Exercise Media Gallery Modal Redesign + Design Philosophy Canvas

**Date**: 2026-08-26  
**Status**: Approved for Implementation  
**Author**: AI Assistant  
**Reviewers**: spec-document-reviewer (iterations 1-2)

---

## 1. Executive Summary

Redesign the exercise media viewing experience in FisioFlow to match modern photo gallery standards (iPhone Photos, Google Photos 2024-2025), replacing the current thumbnail-strip-based `ExerciseViewModal` with a full-featured `ExerciseMediaGalleryModal` supporting three viewing modes: Grid, Carousel, and Detail. Simultaneously create a "Clinical Precision" design philosophy canvas (3-page visual artifact).

---

## 2. Problem Statement

### Current State
- `ExerciseViewModal` (671 lines) uses a Dialog with a horizontal thumbnail strip at bottom
- Limited navigation: click thumbnail only
- No pinch-zoom, no swipe gestures, no full-screen immersive view
- Videos play in iframe only, no native controls
- `ExerciseLibrary` has grid/list/compact views but no gallery access
- `MediaGalleryModal` exists but is folder-based picker, not viewer

### Pain Points
1. **Mobile UX**: Thumbnail strip unusable on touch; no swipe between images
2. **Clinical context lost**: No way to view exercise media at full resolution with clinical metadata
3. **Video limitations**: YouTube/Vimeo in iframe, no seek gestures
4. **Accessibility**: Keyboard navigation incomplete, no screen reader announcements

---

## 3. Solution Overview

### 3.1 Design Philosophy: "Clinical Precision"

**Movement Name**: Clinical Precision / Anatomy of Data

**Core Tenets** (4 paragraphs):

1. **Space as Protocol**: The grid is not a layout—it's a protocol. Like rehabilitation protocols that structure recovery into phases, the Swiss grid system structures visual information into measurable, repeatable units. Every pixel serves a clinical purpose: the 8px baseline mirrors the precision of goniometer readings; the 4px micro-grid echoes the granularity of force plate data. White space is not empty—it's the rest interval between sets, the recovery window where adaptation occurs.

2. **Color as Biomarker**: The palette speaks in clinical signals. Primary blue (#2563EB) carries the authority of evidence-based practice; clinical green (#059669) marks progression and clearance thresholds; warm amber (#D97706) flags precautions and contraindications. No decorative gradients—every chromatic shift communicates state change: rest → active → recovery → discharge. The dark mode isn't aesthetic preference; it's reduced visual fatigue during long documentation sessions.

3. **Typography as Measurement**: Text exists to be read at a glance, not consumed as narrative. WorkSans for UI (legible at 11px on dense dashboards), YoungSerif for clinical callouts (authority of peer-reviewed publication), Tektur for parameter values (monospace precision of lab reports). Numbers align on tabular figures. Units never separate from values. "3×10" is a single token—sets and reps inseparable, like agonist and antagonist.

4. **Motion as Transition**: Animation duration maps to clinical tempo. 150ms micro-interactions match the latency of proprioceptive feedback. 300ms view transitions mirror the cadence of controlled eccentric loading. No bounce, no elastic overshoot—movement is controlled, intentional, damped. The shared-element transition (thumbnail → fullscreen) is the visual equivalent of progressing from assessment to intervention: same anatomical structure, expanded context.

5. **Layered Information Architecture**: Like MRI slices revealing depth, the interface reveals complexity on demand. Grid view = axial slice (overview). Carousel = sagittal progression (sequential). Detail panel = 3D reconstruction (full clinical context). Each layer preserves the spatial relationship of the previous—no context loss during drill-down. The clinician's mental model remains intact.

### 3.2 Gallery Modal Architecture

**New Component**: `ExerciseMediaGalleryModal` (orchestrator)

**Three Viewing Modes**:
| Mode | Purpose | Interaction |
|------|---------|-------------|
| **Grid** | Browse all media at once | Click→Carousel, Pinch→Resize, Long-press→Select |
| **Carousel** | Immersive viewing | Swipe←→, Pinch-zoom, Tap-hold seek (video), ESC/↓ dismiss |
| **Detail** | Clinical context | Sidebar panel (params, pathologies, references) |

**Technology Stack**:
- **PhotoSwipe 5** (`photoswipe` v5.4.4) — Core lightbox engine (vanilla JS, zero deps)
- **Custom React Wrapper** (`src/lib/photoswipe-wrapper.ts`) — Thin React bridge, no `react-photoswipe-gallery` (unmaintained)
- **Embla Carousel** (existing) — Thumbnail strip navigation only
- **CustomModal** (existing) — Full-screen modal container with focus trap
- **OptimizedImage** (existing) — Responsive images with fallbacks
- **@tanstack/react-virtual** — Grid virtualization for 100+ items

---

## 4. Technical Specification

### 4.1 New Files to Create

```
src/components/exercises/
├── hooks/
│   ├── useExerciseMediaGallery.ts         # Core gallery logic (orchestrates sub-hooks)
│   ├── useGalleryViewMode.ts              # View mode state machine
│   ├── useGalleryKeyboard.ts              # Keyboard navigation (all modes)
│   ├── useGallerySelection.ts             # Selection mode logic
│   └── useGalleryFocusTrap.ts             # Focus trap + screen reader announcements
├── ExerciseMediaViewer.tsx                # PhotoSwipe viewer (uses wrapper)
├── ExerciseMediaGalleryModal.tsx          # Modal shell only (portal, focus trap, ESC)
└── media/
    ├── MediaGrid.tsx                      # Justified grid (uses mediaLayout + virtualization)
    ├── MediaThumbnailStrip.tsx            # Embla-powered strip
    ├── VideoSlide.ts                      # PhotoSwipe custom slide CLASS (not React component)
    ├── YouTubeSlide.ts                    # PhotoSwipe custom slide CLASS
    ├── MediaMetadataPanel.tsx             # Clinical sidebar
    ├── ComparisonSlider.tsx               # Before/After (reuse PatientMediaGallery)
    └── MediaActions.tsx                   # Share/Download/Fav
```

**Shared lib files:**
```
src/lib/
├── photoswipe-wrapper.ts                  # PhotoSwipe 5 React bridge
├── mediaLayout.ts                         # Pure justified layout algorithm
├── clinicalTokens.ts                      # Clinical Precision design tokens
└── types/
    └── mediaGallery.ts                    # TypeScript interfaces (shared)
```

### 4.2 Files to Modify

| File | Changes |
|------|---------|
| `ExerciseViewModal.tsx` | Remove thumbnail strip (lines 370-412); Add "Abrir Galeria" header button; Pass `exercise.media[]` to gallery modal; Verify no other consumers depend on thumbnail strip DOM |
| `ExerciseLibrary.tsx` | Add gallery button to `ExerciseCard` dropdown (line 322), `ExerciseListItem` actions (line 483), `ExerciseCompactCard` (line 621); Ensure no conflicting actions in dropdowns |
| `ExerciseLibraryModal.tsx` | Add gallery button in selection mode footer; Clarify: multi-select for HEP prescription → single gallery with all selected exercises' media |
| `src/styles/bundles/exercise-media-gallery.css` | New CSS bundle for PhotoSwipe theme, grid utilities, animations, focus-visible styles |
| `src/lib/clinicalTokens.ts` | **NEW** — Clinical Precision design tokens (colors, spacing, typography, motion) as CSS variables |

### 4.2.1 Integration Verification Checklist

Before modifying, verify:
- [ ] Search codebase for `thumbnailStrip`, `mediaThumbnails`, `useMediaThumbnails` — no other consumers
- [ ] Confirm `DropdownMenuItem` import path in ExerciseCard (line 322)
- [ ] Confirm `ExerciseListItem` actions area (line 483) has space for gallery button
- [ ] Confirm `ExerciseCompactCard` action area (line 621) has space for gallery button
- [ ] `MediaGalleryModal` (folder picker) — rename to `MediaPickerModal` to avoid collision

### 4.3 Type Definitions (`mediaGallery.ts`)

```typescript
export interface MediaItem {
  id: string;
  url: string;
  type: 'image' | 'video' | 'youtube';
  thumbnailUrl?: string;
  caption?: string;
  orderIndex?: number;
  exerciseName?: string;
  exerciseCategory?: string;
}

export type ViewMode = 'grid' | 'carousel' | 'detail';

export interface GalleryState {
  viewMode: ViewMode;
  activeIndex: number;
  isFullscreen: boolean;
  selectedItems: string[];
  isSelectionMode: boolean;
}

export interface GalleryConfig {
  initialIndex?: number;
  initialViewMode?: ViewMode;
  enableSelection?: boolean;
  enableComparison?: boolean;
  onClose?: () => void;
  onItemSelect?: (item: MediaItem, index: number) => void;
}
```

### 4.4 Core Hook (`useExerciseMediaGallery.ts`)

**Responsibilities**:
- Keyboard navigation: ←/→ (navigate), ESC (close/dismiss), Enter (open), Home/End (first/last)
- Touch gestures: Swipe navigation, pinch-zoom (delegated to PhotoSwipe), swipe-down dismiss
- View mode state machine: grid ↔ carousel ↔ detail
- Selection mode: multi-select, bulk actions
- Active index synchronization across modes
- Focus trap management for accessibility
- Reduced motion preference respect

### 4.5 PhotoSwipe Viewer (`ExerciseMediaViewer.tsx`)

**Architecture**: Uses custom `photoswipe-wrapper.ts` bridge (not `react-photoswipe-gallery`)

**Wrapper Responsibilities** (`src/lib/photoswipe-wrapper.ts`):
- Initialize PhotoSwipe 5 Lightbox instance
- Manage dynamic import (code splitting)
- Register custom slide types (VideoSlide, YouTubeSlide) via `pswp.contentLoader.addSlide()`
- Expose React-friendly API: `open(index)`, `close()`, `goTo(index)`, `on(event, handler)`
- Handle React lifecycle: mount → init, unmount → destroy
- Sync React state ↔ PhotoSwipe state (active index, zoom level)

**Configuration**:
```typescript
// Dynamic import for code splitting
const Lightbox = await import('photoswipe/lightbox');
const PhotoSwipe = await import('photoswipe');

// Options
const pswpOptions = {
  bgOpacity: 0.95,
  wheelToZoom: true,
  pinchToClose: true,
  closeOnVerticalDrag: true,
  hideAnimationDuration: 200,
  showAnimationDuration: 300,
  // Custom UI elements (PhotoSwipe 5 API)
  uiElements: [
    { name: 'custom-caption', order: 9, isButton: false, html: CaptionComponent },
    { name: 'download', order: 10, isButton: true, onClick: handleDownload },
    { name: 'share', order: 11, isButton: true, onClick: handleShare },
    { name: 'favorite', order: 12, isButton: true, onClick: handleFavorite },
    { name: 'close', order: 13, isButton: true }, // built-in
  ],
  // Data source with dimensions for smooth zoom
  dataSource: mediaItems.map((item, i) => ({
    ...item,
    width: item.width || 1920,
    height: item.height || 1080,
    // Slide type determined by item.type
    // Custom slides registered via contentLoader
  })),
};
```

**Custom Slide Classes** (TypeScript, not React components):
```typescript
// VideoSlide.ts — extends PhotoSwipe Slide class
class VideoSlide extends Slide {
  constructor(data, pswp) {
    super(data, pswp);
    this.type = 'html';
  }
  // Override content loading
  load() {
    // Create <video> with custom controls
    // Tap left 1/3 → seek -10s, right 1/3 → +10s
    // Hold → 2x/4x scrub preview
    // Return HTML element
  }
}

// YouTubeSlide.ts — extends PhotoSwipe Slide class
class YouTubeSlide extends Slide {
  constructor(data, pswp) {
    super(data, pswp);
    this.type = 'html';
  }
  load() {
    // Create sandboxed iframe with allow="autoplay; encrypted-media; picture-in-picture"
    // Lazy load on slide activation
    // Fallback: "Open on YouTube" button
  }
}
```

**Registration** (in wrapper init):
```typescript
pswp.contentLoader.addSlide('video', VideoSlide);
pswp.contentLoader.addSlide('youtube', YouTubeSlide);
```

### 4.6 Video Accessibility (WCAG AA)

- **Captions/Subtitles**: Support `.vtt` tracks via `track` element in VideoSlide
- **Audio Description**: Optional secondary audio track for clinical videos
- **Keyboard Controls**: Space (play/pause), ←/→ (seek ±10s), ↑/↓ (volume), M (mute), F (fullscreen)
- **Reduced Motion**: Disable auto-play, auto-advance, spring-back dismiss

### 4.7 Grid Layout Algorithm (`src/lib/mediaLayout.ts`)

**Pure Function** (testable, reusable):
```typescript
// Row height targeting algorithm (Google Photos FlexLayout)
export interface LayoutItem { width: number; height: number; id: string; }
export interface RowLayout { items: LayoutItem[]; height: number; width: number; }

export function calculateJustifiedLayout(
  items: LayoutItem[],
  containerWidth: number,
  options: {
    targetRowHeight: number;      // default 200
    maxRowHeight: number;         // default 320
    minRowHeight: number;         // default 120
    gap: number;                  // default 4
    forceAspectRatio?: boolean;   // false = preserve aspect
  }
): { rows: RowLayout[]; totalHeight: number } {
  // 1. Scale each item to target height
  // 2. Accumulate widths + gaps until exceeding containerWidth
  // 3. Scale row down to fit exactly (maintains aspect ratios)
  // 4. Handle panoramas (width/height > 2.5) — place alone or with 1-2 others
  // 5. Handle tall portraits (height/width > 2) — may span rows via grid-row
  // Returns rows with calculated heights
}
```

**Virtualized Grid** (`MediaGrid.tsx`):
```typescript
import { useVirtualizer } from '@tanstack/react-virtual';

const virtualizer = useVirtualizer({
  count: rows.length,
  getScrollElement: () => parentRef.current,
  estimateSize: () => 200,
  overscan: 5,
});

// Render only visible rows + overscan
```

**CSS Grid Fallback** (for non-virtualized, < 50 items):
```css
.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  grid-auto-rows: 180px;
  gap: 4px;
  grid-auto-flow: dense;
}
.media-grid-item.panorama { grid-column: span 2; }
.media-grid-item.portrait { grid-row: span 2; }
```

### 4.8 Focus Trap & Screen Reader Announcements

**Focus Trap** (`useGalleryFocusTrap.ts`):
- On modal open: save active element, trap focus within modal
- Tab/Shift+Tab cycles within modal only
- On close: restore focus to trigger element
- Uses `focus-trap-react` or custom implementation with `tabIndex` management

**Live Region Announcements**:
```typescript
// ARIA live region for screen readers
<div aria-live="polite" aria-atomic="true" className="sr-only">
  {announcement} // e.g., "Image 3 of 12. Exercise: Shoulder Abduction. Category: Strengthening."
</div>

// Updated on: index change, view mode change, zoom level change
```

### 4.9 2D Grid Keyboard Navigation (`useGalleryKeyboard.ts`)

**Grid Mode** (2D spatial navigation):
| Key | Action |
|-----|--------|
| ← | Previous item (wrap to prev row end) |
| → | Next item (wrap to next row start) |
| ↑ | Item in row above (same column) |
| ↓ | Item in row below (same column) |
| Home | First item |
| End | Last item |
| PageUp | First item in viewport |
| PageDown | Last item in viewport |
| Enter/Space | Open carousel at focused item |
| ESC | Close modal / exit selection mode |

**Carousel Mode** (1D linear):
| Key | Action |
|-----|--------|
| ← | Previous slide |
| → | Next slide |
| Home | First slide |
| End | Last slide |
| ESC / ↓ | Close modal (swipe-down gesture on mobile) |
| + / = | Zoom in |
| - / _ | Zoom out |
| 0 | Reset zoom |
| F | Toggle fullscreen |

**Shared** (all modes):
- `?` → Show keyboard shortcuts help overlay

### 4.10 Design Tokens (`src/lib/clinicalTokens.ts`)

**Clinical Precision Design Tokens** (CSS variables for theming):
```typescript
// Colors
export const clinicalColors = {
  // Primary - Evidence-based authority
  primary: { 50: '#EFF6FF', 100: '#DBEAFE', 500: '#2563EB', 600: '#1D4ED8', 700: '#1E40AF' },
  // Success - Progression/Clearance
  success: { 50: '#ECFDF5', 100: '#D1FAE5', 500: '#059669', 600: '#047857', 700: '#065F46' },
  // Warning - Precautions/Contraindications
  warning: { 50: '#FFFBEB', 100: '#FEF3C7', 500: '#D97706', 600: '#B45309', 700: '#92400E' },
  // Neutral - UI chrome
  neutral: { 50: '#F8FAFC', 100: '#F1F5F9', 200: '#E2E8F0', 500: '#64748B', 900: '#0F172A' },
} as const;

// Spacing (8px baseline, 4px micro-grid)
export const clinicalSpacing = {
  0: '0',
  1: '4px',    // micro-grid
  2: '8px',    // baseline
  3: '12px',
  4: '16px',
  6: '24px',
  8: '32px',
  12: '48px',
  16: '64px',
} as const;

// Typography
export const clinicalTypography = {
  fontFamilies: {
    ui: 'WorkSans, system-ui, sans-serif',
    callout: 'YoungSerif, Georgia, serif',
    data: 'Tektur, "SF Mono", monospace',
  },
  fontSizes: {
    xs: '11px',    // dense UI
    sm: '13px',    // labels
    base: '15px',  // body
    lg: '18px',    // headings
    xl: '24px',    // section titles
    '2xl': '32px', // page titles
  },
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeights: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

// Motion (clinical tempo)
export const clinicalMotion = {
  durations: {
    micro: '150ms',    // proprioceptive feedback
    standard: '300ms', // eccentric loading cadence
    macro: '500ms',    // phase transitions
  },
  easings: {
    clinical: 'cubic-bezier(0.4, 0, 0.2, 1)', // controlled, damped
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)', // only for shared-element
  },
} as const;

// CSS Variable Output
export function generateClinicalCSSVariables(): string {
  // Generates :root { --color-primary-500: #2563EB; --spacing-2: 8px; ... }
}
```

#### ExerciseViewModal → Gallery
```typescript
// In ExerciseViewModal header actions:
<Button
  variant="ghost"
  size="icon"
  onClick={() => setGalleryOpen(true)}
  title="Abrir Galeria"
>
  <Grid className="h-4 w-4" />
  <span className="hidden sm:inline">Galeria</span>
</Button>

// Pass media list:
<ExerciseMediaGalleryModal
  open={galleryOpen}
  onOpenChange={setGalleryOpen}
  exercise={activeExercise}
  initialIndex={mediaList.findIndex(m => m.id === activeMediaId)}
  initialViewMode="carousel"
/>
```

#### ExerciseLibrary → Gallery
```typescript
// In ExerciseCard dropdown (line 322):
<DropdownMenuItem onClick={() => openGallery(exercise)}>
  <Image className="h-4 w-4 mr-2" />
  Visualizar Galeria
</DropdownMenuItem>

// In ExerciseListItem actions (line 483):
<Button onClick={() => openGallery(exercise)} variant="ghost" size="icon">
  <Grid className="h-4 w-4" />
</Button>

// In ExerciseCompactCard (line 621):
<Button onClick={() => openGallery(exercise)} variant="ghost" size="icon">
  <Grid className="h-4 w-4" />
</Button>
```

---

## 5. Design Philosophy Canvas Specification

### 5.1 Output Format
- **3 pages** (A4, 300 DPI, PDF + PNG)
- **Page 1**: "The Grid" — Protocol structures, parameter tables
- **Page 2**: "The Carousel" — Sequential rehabilitation timeline
- **Page 3**: "The Detail" — Anatomical precision, measurement callouts

### 5.2 Visual Language (Mapped to Design Tokens)
- **Fonts**: WorkSans (UI), YoungSerif (callouts), Tektur (data) → `clinicalTypography.fontFamilies`
- **Colors**: Clinical blue #2563EB, Clinical green #059669, Warning amber #D97706, Neutral slate scale → `clinicalColors`
- **Grid**: 8px baseline, 4px micro-grid → `clinicalSpacing`
- **Motion**: 150ms micro, 300ms standard → `clinicalMotion.durations`
- **Elements**: Repeating geometric patterns, clinical notation symbols, sparse typography

### 5.3 Implementation Approach
- **Design Tokens First**: Generate `clinicalTokens.ts` → CSS variables → used by canvas generator
- **Canvas Generation**: Use Figma API (preferred) or SVG → PDF for maintainability
  - Figma: Design in Figma, export via API, generate PDF
  - Fallback: Programmatic SVG with `@svgdotjs/svg.js` → `pdfkit` for PDF
- **Fonts**: Load from `./canvas-fonts/` directory (WorkSans, YoungSerif, Tektur — verify SIL OFL licensing)
- **Each page** as separate render pass, then combine to PDF

---

## 6. Acceptance Criteria

### 6.1 Gallery Modal
- [ ] Opens from ExerciseViewModal in <300ms (dynamic import)
- [ ] Carousel: Swipe navigation 60fps on 3-year-old phones
- [ ] Carousel: Pinch-zoom smooth to 4x, pan when zoomed
- [ ] Carousel: Tap-hold seek on video (-10s/+10s, hold for 2x/4x)
- [ ] Carousel: Swipe-down to dismiss (mobile), spring-back animation
- [ ] Carousel: Keyboard ←/→ navigate, ESC close, Home/End first/last
- [ ] Carousel: Video keyboard controls (Space=play/pause, ←/→=seek, ↑/↓=volume, M=mute, F=fullscreen)
- [ ] Grid: Justified layout preserves aspect ratios, no cropping
- [ ] Grid: Pinch/wheel to resize thumbnails (4 sizes)
- [ ] Grid: Virtualized rendering for 100+ items (@tanstack/react-virtual)
- [ ] Grid: 2D keyboard navigation (←/→/↑/↓, Home/End, PageUp/PageDown, Enter=open)
- [ ] Thumbnail strip: Embla carousel, active centered, click to navigate
- [ ] View mode transitions: Shared element (grid→carousel), scroll-to-active (carousel→grid)
- [ ] Video: Inline playback, PiP support, poster from thumbnail, captions (.vtt)
- [ ] YouTube: Embedded iframe (sandboxed), lazy load, external fallback
- [ ] Metadata: Exercise name + category in caption overlay
- [ ] Actions: Share (native), Download (original), Favorite (sync), Open in ExerciseViewModal
- [ ] Accessibility: Focus trap, ARIA labels, screen reader announces "Image 3 of 12. Exercise: Shoulder Abduction. Category: Strengthening."
- [ ] Accessibility: ARIA live region updates on index/viewMode/zoom change
- [ ] Reduced motion: Disables animations when `prefers-reduced-motion`; disables swipe gestures (use click), auto-advance, spring-back dismiss

### 6.2 Integration
- [ ] ExerciseViewModal thumbnail strip removed, gallery button added
- [ ] ExerciseLibrary all three card variants have gallery access
- [ ] ExerciseLibraryModal selection mode has gallery button
- [ ] TypeScript: Zero errors, strict mode
- [ ] Lint: Zero warnings
- [ ] Bundle size: PhotoSwipe code-split, <50KB added to main bundle

### 6.3 Design Philosophy Canvas
- [ ] 3 pages generated at 300 DPI
- [ ] PDF + PNG outputs
- [ ] Fonts loaded from canvas-fonts directory
- [ ] Clinical Precision philosophy document (.md) created
- [ ] Visual language matches manifesto tenets

---

## 7. Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| PhotoSwipe v5 API drift | Low | Medium | Pin exact version (5.4.4); integration tests |
| Touch gesture conflicts (scroll vs swipe) | Medium | High | `touch-action: manipulation` on viewer; `touch-action: pan-y` on thumbnail strip; passive listeners on grid |
| Video autoplay policy restrictions | High | Medium | Muted autoplay only; require user gesture for sound; `playsinline` + `webkit-playsinline` |
| Bundle size increase | Medium | Low | Dynamic import PhotoSwipe; lazy load video/youtube slides; tree-shake unused UI elements |
| iOS Safari viewport/gesture quirks | Medium | Medium | Test on device; CSS `env()` for safe areas; `overscroll-behavior: contain` |
| Existing ExerciseViewModal regression | Low | High | Parallel implementation behind feature flag; E2E tests |
| Embla + PhotoSwipe gesture conflict | Medium | Medium | Separate containers; PhotoSwipe handles viewer, Embla handles strip only; explicit `touch-action` per container |
| iOS Safari `video` playsinline + fullscreen API bugs | High | High | Test `playsinline` + `webkit-playsinline`; fallback to native fullscreen; PiP as alternative |
| PhotoSwipe v5 `closeOnVerticalDrag` conflicts with page scroll | Medium | Medium | Disable on grid view; only enable in carousel mode |
| Hydration mismatch (dynamic import + SSR) | Low | Medium | `ssr: false` on dynamic imports; verify no flash of unstyled content |
| Clinical metadata panel data fetching | Medium | Medium | Specify API contract; mock data shape for development |
| YouTube iframe CSP/embed restrictions | Medium | Medium | Add sandbox attrs; provide "Open on YouTube" fallback |
| Justified layout recalculation performance | Medium | Low | Debounce 150ms on resize/pinch; memoize rows with `useMemo` |

---

## 8. Testing Strategy

| Level | Tools | Coverage |
|-------|-------|----------|
| Unit | Vitest + Testing Library | Hook logic (5 sub-hooks), mediaLayout.ts (pure), clinicalTokens.ts, index management |
| Integration | Vitest + React Testing Library | Modal open/close, view mode transitions, data flow, focus trap, keyboard nav |
| E2E | Playwright | Full journey: Library→Grid→Carousel→Detail; swipe, pinch, keyboard, selection mode |
| Accessibility | axe-core (CI) + Manual | WCAG AA: keyboard (all modes), screen reader (NVDA, VoiceOver), color contrast, focus management |
| Performance | Lighthouse CI + Custom | Budgets: LCP < 2.5s, TBT < 200ms, CLS < 0.1; 100 images load < 2s, video start < 1s |
| Visual Regression | Chromatic + Storybook | Stories for: MediaGrid (empty, 10, 50, 100 items), ExerciseMediaViewer (image, video, youtube), ExerciseMediaGalleryModal (3 modes), MediaThumbnailStrip |

### Accessibility Test Cases (Manual)
- [ ] NVDA + Firefox: Grid navigation announces "Row 2, Column 3, Image 7 of 24"
- [ ] VoiceOver + Safari: Carousel announces "Slide 3 of 12, Exercise: Knee Extension, Video"
- [ ] Keyboard only: Tab order, focus visible, ESC closes, focus restored to trigger
- [ ] Reduced motion: `prefers-reduced-motion` disables animations, spring-back, auto-advance
- [ ] High contrast: All UI elements meet 4.5:1 contrast ratio
- [ ] Zoom 200%: No horizontal scroll, all content accessible

### Storybook Stories Required
```typescript
// MediaGrid.stories.tsx
- Default (20 items)
- Empty state
- Virtualized (100 items)
- Panorama handling
- Selection mode

// ExerciseMediaViewer.stories.tsx
- Image slide
- Video slide (with seek gestures)
- YouTube slide
- Zoom/pan behavior

// ExerciseMediaGalleryModal.stories.tsx
- Grid mode
- Carousel mode
- Detail mode
- Selection mode
- Transition: Grid → Carousel
```

---

## 9. Rollout Plan

1. **Feature Flag**: `enableExerciseMediaGallery` (default: false)
2. **Phase 1**: Internal testing (dev/staging)
3. **Phase 2**: Beta users (opt-in)
4. **Phase 3**: Gradual rollout (10% → 50% → 100%)
5. **Phase 4**: Deprecate thumbnail strip in ExerciseViewModal
6. **Migration**: Rename `MediaGalleryModal` (folder picker) → `MediaPickerModal` to avoid name collision with new gallery modal

### RTL Support
- Grid layout: `direction: rtl` flips column order automatically (CSS Grid)
- Carousel: PhotoSwipe 5 supports RTL via `rtl: true` option
- Keyboard nav: ←/→ reversed in RTL mode
- Icons: Use logical properties (margin-inline-start/end) not physical

---

## 10. Dependencies

### New Dependencies
```json
{
  "photoswipe": "^5.4.4",
  "@tanstack/react-virtual": "^3.10.0",
  "focus-trap-react": "^11.0.0"
}
```

### Existing Dependencies (leveraged)
- `embla-carousel-react` (already in project) — thumbnail strip only
- `CustomModal` (already in project) — full-screen modal with focus trap
- `OptimizedImage` (already in project) — responsive images with fallbacks
- `useExerciseFavorites` (already in project) — favorite sync
- `ExerciseDifficultyBadge` (already in project) — difficulty display
- `BeforeAfterSlider` (from `PatientMediaGallery`) — comparison mode reuse

---

## 11. Timeline (Realistic: 5-6 weeks / 1 engineer; 3.5 weeks / 2 engineers)

| Week | Phase | Deliverables |
|------|-------|--------------|
| 1-2 | Foundation + PhotoSwipe Wrapper | Types, hooks (5 sub-hooks), photoswipe-wrapper.ts, VideoSlide/YouTubeSlide classes, clinicalTokens.ts |
| 2-3 | Grid + Virtualization | mediaLayout.ts (pure), MediaGrid with @tanstack/react-virtual, MediaThumbnailStrip (Embla) |
| 3-4 | Modal Shell + Viewer | ExerciseMediaGalleryModal (shell), ExerciseMediaViewer (PhotoSwipe integration), focus trap, live regions |
| 4 | Integration | ExerciseViewModal updates, ExerciseLibrary (3 variants), ExerciseLibraryModal, MediaPickerModal rename |
| 4-5 | Clinical Features | MediaMetadataPanel, ComparisonSlider (reuse), MediaActions, video captions support |
| 5 | Polish + Canvas | CSS bundle, accessibility audit (axe + manual), Clinical Precision canvas (3 pages, 300 DPI PDF/PNG) |
| 5-6 | Testing + Spec Review | E2E tests (Playwright), a11y test cases (NVDA/VoiceOver), visual regression (Storybook), performance budgets |

### Parallelization Opportunities (2 engineers)
- **Engineer A**: PhotoSwipe wrapper, VideoSlide, YouTubeSlide, Viewer, Modal shell
- **Engineer B**: Grid layout, virtualization, thumbnail strip, design tokens, canvas
- **Shared**: Integration, clinical features, testing

---

## 12. Error Handling & Edge States

### 12.1 Error Boundaries
- `ExerciseMediaGalleryBoundary` wraps the entire modal; catches render errors in slides
- `VideoSlideErrorBoundary` wraps individual video slides; fallback to thumbnail + error message
- Fallback UI is minimal: Clinical blue error icon + retry button

### 12.2 Loading States
- **Initial load**: Skeleton grid (gray placeholder aspect-ratio boxes)
- **Video**: Poster image with loading spinner until `loadeddata` event
- **YouTube**: Thumbnail with play icon; iframe loads on click only
- **Image zoom**: Blur-up technique (thumbnail → full image)

### 12.3 Empty States
- Grid: "Nenhuma mídia disponível" + clinical icon (clipboard with x)
- Carousel: Same empty state, no navigation arrows visible
- Metadata panel: "Sem metadados clínicos para este exercício"

### 12.4 Failure Cases
- Image failed to load: Broken image icon + retry; keep in DOM for layout stability
- Video failed to load: Error message in slide + "Open original" link
- YouTube blocked: CSP error caught; show "Open on YouTube" external link
- Network offline: Toast notification "Sem conexão — algumas mídias podem não carregar"

---

## 13. Sign-off

- [ ] **Technical Lead**: Architecture review
- [ ] **Design Lead**: Visual/UX review
- [ ] **Clinical Lead**: Metadata/clinical accuracy review
- [ ] **Accessibility Lead**: WCAG compliance review
- [ ] **Product Owner**: Final approval

---

*Document version 2.0 — Ready for implementation*