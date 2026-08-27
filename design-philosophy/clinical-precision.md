# Clinical Precision Design Philosophy

> **"Design is not decoration. It is clinical precision made visible."**

## Core Tenets

### 1. Clinical Clarity Over Aesthetic Perfection
Every pixel must serve a clinical purpose. Visual elements exist to reduce cognitive load for the physiotherapist, not to impress with visual flair. When a therapist scrolls through an exercise library at 11 PM after a 12-hour shift, the interface must make the right choice obvious in under 2 seconds.

### 2. Surgical Information Architecture
- **Primary action always visible**: The most likely next action occupies the most visual weight.
- **Progressive disclosure**: Advanced options are one click away, never buried 3 menus deep.
- **Information density tuned for speed**: Grid view maximizes throughput for browsing; detail view maximizes comprehension for decision-making.

### 3. Color as Clinical Signal
Our palette is purpose-built for clinical decision making:

| Color | Hex | Clinical Meaning |
|-------|-----|------------------|
| Clinical Blue | `#2563eb` | Primary actions, trusted pathways, "proceed" |
| Clinical Green | `#059669` | Success, completion, safe to proceed |
| Warning Amber | `#d97706` | Caution, requires review, attention needed |

No decorative colors. Every color must be interpretable in the context of patient care.

### 4. Typography Hierarchy for Clinical Scanning
- **Headlines**: Tektur — bold, compressed, optimized for scanning at distance (monitor edge → central vision)
- **Body**: Work Sans — neutral, highly legible at 12–16px, supports long-form reading of clinical notes
- **Accented text**: Young Serif — used sparingly for clinical citations, references, and evidence markers

Typography sizes follow a 1.25 scale ratio: 16px body → 20px → 25px → 31px → 39px → 49px headings. No intermediate sizes.

### 5. Interaction Grammar: "iPhone Photos" Pattern Language
The exercise media gallery is modeled after iPhone Photos and Google Photos — the most universally understood media interaction paradigm. This is not aesthetic copying; it is leveraging 15 years of collective muscle memory.

**Key principles:**
- Tap to view full screen
- Pinch to zoom (with physics-based inertia)
- Swipe left/right to navigate between media items
- Long-press to enter selection mode
- Three-dot menu for actions contextual to the current view
- Grid view for scanning, carousel for sequential review, detail for focused examination

### 6. Accessibility as Non-Negotiable Baseline
Every component must be usable by a physiotherapist with:
- Motor impairment (keyboard-only navigation, large touch targets ≥44px)
- Visual impairment (WCAG AAA contrast, screen reader landmarks, semantic HTML)
- Cognitive fatigue (clear labels, consistent placement, no jargon without tooltips)

If it fails any of these, it fails entirely.

## Application: Exercise Media Gallery

### View Modes (3 Variants)

#### 1. Grid View (Justified Layout)
- **Use case**: Browsing large media collections
- **Layout**: Masonry-free justified grid (equal row heights, scaled thumbnails)
- **Interaction**: Click any thumbnail → detail view. Hover → reveal quick actions (download, share, favorite)
- **Keyboard**: Tab navigates grid, arrow keys move between items
- **Visual density**: Maximum — fit as many thumbnails as possible while maintaining 120px minimum width

#### 2. Carousel View (Horizontal Scroll)
- **Use case**: Sequential review of a patient's progress media
- **Layout**: Fixed-height carousel with partial peek of next/previous items
- **Interaction**: Swipe/drag to scroll, click item → detail view
- **Visual density**: Medium — emphasizes one primary item with context of neighbors

#### 3. Detail View (Full-Screen Lightbox)
- **Use case**: Clinical examination of a single media item
- **Layout**: Full-screen with overlay controls, metadata panel on right (desktop) or bottom (mobile)
- **Interaction**: 
  - Arrow keys / swipe → navigate
  - Spacebar → play/pause video
  - Ctrl+Click / Cmd+Click → multi-select range
  - Backspace → close
- **Metadata panel**: Shows title, description, date, duration, tags, and action buttons (download, share, compare, edit)

### Clinical Workflow Integration
1. **Browse**: Start in grid view to see all media at a glance
2. **Select**: Tap any thumbnail to enter detail view
3. **Navigate**: Swipe or use arrow keys to move through media
4. **Act**: Use metadata panel or action bar to download, share, or set as primary image
5. **Compare**: Use the comparison slider to view before/after pairs
6. **Return**: Backspace or click outside to return to grid

### Selection Mode
- **Trigger**: Long-press thumbnail (mobile) / Shift+Click (desktop) / "Select" button in detail view
- **Actions**: Select All, Download Selected, Share Selected, Add to Protocol
- **Visual feedback**: Checkmarks appear on selected items, action bar appears at bottom

## Design Tokens

```
--clinical-blue:     #2563eb
--clinical-green:    #059669
--warning-amber:     #d97706

--font-body:         Work Sans
--font-headline:     Tektur
--font-accent:       Young Serif

--radius-sm:         4px
--radius-md:         8px
--radius-lg:         16px
--radius-full:       9999px
```

## Anti-Patterns (Do Not)

- ❌ Glassmorphism or transparency effects
- ❌ Decorative animations that delay clinical tasks
- ❌ Color-only status indicators (always pair with text/icon)
- ❌ Hover-only actions (must be discoverable without hover)
- ❌ Context menus that require right-click (touch devices)
- ❌ Modal-in-modal nesting beyond 1 level
- ❌ Non-standard keyboard shortcuts

---

*This philosophy is living. Any component change that contradicts these principles requires a design review.*
