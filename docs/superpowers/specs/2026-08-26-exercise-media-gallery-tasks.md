Task Breakdown: Exercise Media Gallery Redesign
Spec: docs/superpowers/specs/2026-08-26-exercise-media-gallery-design.md
Start Date: 2026-08-26
Estimated Duration: 5-6 weeks (1 engineer) / 3.5 weeks (2 engineers)

==================================================
PHASE 1: FOUNDATION (Week 1-2)
==================================================

T-01: Create type definitions (src/lib/types/mediaGallery.ts)
- MediaItem interface (id, url, type, thumbnailUrl, caption, dimensions, exerciseName, exerciseCategory, orderIndex)
- GalleryState interface (viewMode, activeIndex, isFullscreen, selectedItems, isSelectionMode)
- GalleryConfig interface (initialIndex, initialViewMode, enableSelection, onClose, onItemSelect)
- SlideData interface (PhotoSwipe data mapping)
- 2h | ESTIMATE: Small

T-02: Create clinicalTokens.ts (src/lib/clinicalTokens.ts)
- clinicalColors (clinical blue, green, warning amber, neutral slate)
- clinicalSpacing (8px baseline, 4px micro-grid)
- clinicalTypography (font families, sizes, font weights, line heights)
- clinicalMotion (durations, easings)
- generateClinicalCSSVariables() function
- 3h | ESTIMATE: Medium

T-03: Create PhotoSwipe React wrapper (src/lib/photoswipe-wrapper.ts)
- Dynamic import of photoswipe/lightbox and photoswipe
- createLightbox() function with config
- registerCustomSlides() for VideoSlide and YouTubeSlide
- React state ↔ PhotoSwipe state sync
- Lifecycle: init on mount, destroy on unmount
- 8h | ESTIMATE: Large

T-04: Create VideoSlide class (src/components/exercises/media/VideoSlide.ts)
- extends PhotoSwipe Slide class
- type = 'html'
- createVideoElement() with playsinline, webkit-playsinline, muted autoplay
- Tap zones: left 1/3 seek -10s, right 1/3 +10s, center play/pause
- Hold for 2x/4x scrub preview
- Track element support for .vtt captions
- Error boundary: fallback to thumbnail + error message
- 6h | ESTIMATE: Medium

T-05: Create YouTubeSlide class (src/components/exercises/media/YouTubeSlide.ts)
- extends PhotoSwipe Slide class
- type = 'html'
- Lazy-load sandboxed iframe
- allow="autoplay; encrypted-media; picture-in-picture"
- Fallback: "Open on YouTube" external link
- Unload iframe on slide leave (cleanup)
- 6h | ESTIMATE: Medium

T-06: Create useExerciseMediaGallery hook
- Orchestrates all sub-hooks
- Manages GalleryState (viewMode, activeIndex, selection)
- Exposes open/close, goTo, setViewMode, toggleSelection
- Feature flag check (enableExerciseMediaGallery)
- 4h | ESTIMATE: Medium

T-07: Create useGalleryViewMode hook
- State machine: grid <-> carousel <-> detail
- Transition state for animations
- Reduced motion preference detection
- 3h | ESTIMATE: Small

T-08: Create useGalleryKeyboard hook
- Grid mode: 2D navigation (←→↑↓, Home, End, PageUp, PageDown, Enter)
- Carousel mode: 1D navigation (←→, Home, End, +/- zoom, 0 reset, F fullscreen, Space play/pause)
- Escape to close
- ? for help overlay
- 5h | ESTIMATE: Medium

T-09: Create useGallerySelection hook
- Multi-select mode: long-press to enter selection
- Toggle item selection
- Select all / none
- Bulk actions (if enabled)
- 3h | ESTIMATE: Small

T-10: Create useGalleryFocusTrap hook
- Trap focus within modal
- Save/restore active element on open/close
- ARIA live region announcements
- "Image 3 of 12. Exercise: Shoulder Abduction."
- 4h | ESTIMATE: Medium

==================================================
PHASE 2: GRID + LAYOUT (Week 2-3)
==================================================

T-11: Create mediaLayout.ts (src/lib/mediaLayout.ts) (pure function)
- calculateJustifiedLayout(items, containerWidth, options)
- Row height targeting algorithm (Google Photos FlexLayout)
- Panorama handling (aspect ratio > 2.5)
- Portrait handling (aspect ratio > 2:1)
- Unit tests: empty, single item, mixed sizes, panoramas
- 6h | ESTIMATE: Medium

T-12: Create MediaGrid component
- Uses mediaLayout.ts for row calculation
- Uses @tanstack/react-virtual for rows
- Click to navigate to carousel
- Long-press to enter selection mode
- Pinch-to-resize (4 thumbnail sizes)
- 2D keyboard navigation via useGalleryKeyboard
- ARIA grid roles
- 8h | ESTIMATE: Large

T-13: Create MediaThumbnailStrip component (Embla)
- Horizontal carousel of thumbnails below viewer
- Active thumbnail centered + highlighted
- Click to navigate to that media item
- CSS: touch-action: pan-y (avoid conflict with viewer swipe)
- 5h | ESTIMATE: Medium

T-14: Create CSS bundle (src/styles/bundles/exercise-media-gallery.css)
- PhotoSwipe theme overrides (clinical colors)
- Grid layout CSS (fallback)
- Animation keyframes (300ms damped transitions)
- Focus-visible styles (2px solid clinical-blue)
- Safe area insets (env())
- 3h | ESTIMATE: Small

==================================================
PHASE 3: MODAL + VIEWER (Week 3-4)
==================================================

T-15: Create ExerciseMediaViewer component
- Uses photoswipe-wrapper.ts
- Renders PhotoSwipe lightbox in hidden container
- Custom caption overlay (exercise name + category)
- Custom action buttons (download, share, favorite, open in ExerciseViewModal)
- Video keyboard controls integration
- 8h | ESTIMATE: Large

T-16: Create MediaMetadataPanel component
- Clinical sidebar (detail mode)
- Exercise parameters (sets, reps, load)
- Pathology references
- External resource links
- Collapsible on mobile
- 6h | ESTIMATE: Medium

T-17: Create MediaActions component
- Download (original resolution)
- Share (Web Share API, clipboard fallback)
- Favorite (sync to useExerciseFavorites)
- Open in ExerciseViewModal
- 4h | ESTIMATE: Medium

T-18: Create ExerciseMediaGalleryModal component (shell)
- Uses CustomModal as wrapper
- Manages view mode state
- Coordinates Grid/Carousel/Detail
- Focus trap + ESC to close
- Reduced motion handling
- Feature flag gating
- 8h | ESTIMATE: Large

T-19: Create ComparisonSlider component
- Reuse BeforeAfterSlider from PatientMediaGallery
- Adapt for exercise before/after media
- 3h | ESTIMATE: Small

==================================================
PHASE 4: INTEGRATION (Week 4)
==================================================

T-20: Integrate gallery button into ExerciseViewModal
- Remove thumbnail strip (lines 370-412)
- Add "Abrir Galeria" header button
- Pass exercise.media[] to ExerciseMediaGalleryModal
- Verify no other consumers of thumbnail strip
- 4h | ESTIMATE: Medium

T-21: Integrate gallery button into ExerciseLibrary (3 variants)
- ExerciseCard dropdown (line 322)
- ExerciseListItem actions (line 483)
- ExerciseCompactCard (line 621)
- 4h | ESTIMATE: Medium

T-22: Integrate gallery button into ExerciseLibraryModal
- Selection mode footer
- Multi-select → single gallery with all selected media
- 3h | ESTIMATE: Small

T-23: Rename MediaGalleryModal → MediaPickerModal
- Find all consumers
- Rename file + all imports
- Update tests
- 2h | ESTIMATE: Small

==================================================
PHASE 5: STORYBOOK + TESTING (Week 5-6)
==================================================

T-24: Create Storybook stories
- MediaGrid.stories.tsx (5 variants)
- ExerciseMediaViewer.stories.tsx (4 variants)
- ExerciseMediaGalleryModal.stories.tsx (5 variants)
- MediaThumbnailStrip.stories.tsx
- 4h | ESTIMATE: Medium

T-25: Create unit tests (Vitest)
- mediaLayout.ts (pure function tests)
- clinicalTokens.ts (token validation)
- useGalleryKeyboard (all key combos)
- useGalleryViewMode (state transitions)
- useGalleryFocusTrap (focus trap logic)
- 8h | ESTIMATE: Large

T-26: Create integration tests
- Modal open/close with focus trap
- View mode transitions (grid→carousel→detail)
- Keyboard navigation in all modes
- Selection mode
- 6h | ESTIMATE: Medium

T-27: Create E2E tests (Playwright)
- Full journey: Library → Grid → Carousel → Detail
- Swipe navigation (touch simulation)
- Pinch-zoom (touch simulation)
- Keyboard navigation
- Reduced motion preference
- 8h | ESTIMATE: Large

T-28: Accessibility audit
- axe-core CI integration
- Manual NVDA + VoiceOver tests (6 cases from spec)
- Performance budget validation
- Visual regression baselines
- 6h | ESTIMATE: Medium

==================================================
PHASE 6: CLINICAL PRECISION CANVAS (Week 5)
==================================================

T-29: Create Clinical Precision design philosophy document (clinical-precision.md)
- 4 tenets as manifesto
- Design token mapping
- 2h | ESTIMATE: Small

T-30: Generate 3-page canvas (PDF + PNG at 300 DPI)
- Page 1: "The Grid" — Protocol structures, parameter tables
- Page 2: "The Carousel" — Sequential rehabilitation timeline
- Page 3: "The Detail" — Anatomical precision, measurement callouts
- Use clinicalTokens.ts for colors/fonts/spacing
- Use canvas-fonts/ (WorkSans, YoungSerif, Tektur)
- Canvaskit or SVG + pdfkit
- 8h | ESTIMATE: Large

T-31: Polish + QA
- Stylelint on CSS bundle
- TypeScript strict check
- Final spec review sign-off
- 4h | ESTIMATE: Medium

==================================================
TASK DEPENDENCIES
==================================================
T-03 → T-15 (wrapper needed before viewer)
T-04 → T-15 (VideoSlide class needed for viewer)
T-05 → T-15 (YouTubeSlide class needed for viewer)
T-06 → T-18 (core hook needed for modal shell)
T-07 → T-18
T-08 → T-12, T-15, T-18
T-09 → T-12, T-18
T-10 → T-18
T-11 → T-12 (layout needed before grid)
T-12 → T-18 (grid needed before modal)
T-13 → T-18 (strip needed before modal)
T-14 → T-15, T-18 (styles needed)
T-15 → T-20 (viewer needed for ExerciseViewModal integration)
T-16 → T-18 (metadata panel needed for detail mode)
T-17 → T-15 (actions needed for viewer)
T-18 → T-20, T-21, T-22 (modal needed for integration)

==================================================
FILE INVENTORY (18 new + 4 modified = 22 total)
==================================================
NEW FILES:
1. src/lib/types/mediaGallery.ts
2. src/lib/clinicalTokens.ts
3. src/lib/photoswipe-wrapper.ts
4. src/lib/mediaLayout.ts
5. src/components/exercises/hooks/useExerciseMediaGallery.ts
6. src/components/exercises/hooks/useGalleryViewMode.ts
7. src/components/exercises/hooks/useGalleryKeyboard.ts
8. src/components/exercises/hooks/useGallerySelection.ts
9. src/components/exercises/hooks/useGalleryFocusTrap.ts
10. src/components/exercises/ExerciseMediaViewer.tsx
11. src/components/exercises/ExerciseMediaGalleryModal.tsx
12. src/components/exercises/media/MediaGrid.tsx
13. src/components/exercises/media/MediaThumbnailStrip.tsx
14. src/components/exercises/media/VideoSlide.ts
15. src/components/exercises/media/YouTubeSlide.ts
16. src/components/exercises/media/MediaMetadataPanel.tsx
17. src/components/exercises/media/ComparisonSlider.tsx
18. src/components/exercises/media/MediaActions.tsx
19. src/styles/bundles/exercise-media-gallery.css
20. design-philosophy/clinical-precision.md

MODIFIED FILES:
1. src/components/exercises/ExerciseViewModal.tsx
2. src/components/exercises/ExerciseLibrary.tsx
3. src/components/exercises/ExerciseLibraryModal.tsx
4. src/components/media/MediaGalleryModal.tsx → src/components/media/MediaPickerModal.tsx (rename)

DEPENDENCIES TO ADD:
- photoswipe ^5.4.4
- @tanstack/react-virtual ^3.10.0
- focus-trap-react ^11.0.0
