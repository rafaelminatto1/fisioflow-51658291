# Biomechanics Lab Refactor

A complete consolidation of four separate studio pages (Gait, Jump, Posture, Functional) into a single
`BiomechanicsWorkbench` route with shadcn Tabs, correction of the Morin 2005 spring-mass formulas, removal
of browser-side ML (MoveNet / TF.js / optical flow), and connection of the frontend to the server-side
Workers AI pipeline. The refactor introduces Zustand 5 stores, TanStack Query v5 hooks, a unified
react-konva Stage, property-based tests with fast-check 4.5.3, and a multi-step report workflow
(draft → needs_review → validated → signed).

**Watch for:**
- **confirmed** — `useGoniometry` puts `onAngleMeasured` in its `useEffect` deps; because `PostureStudio` passes an unstable callback, the effect fires twice per measurement, calling `clearGoniometerPoints` a second time before the first clear has committed.
- **confirmed** — `VideoLayer` registers `onLetterboxChange` and `onVideoReady` in effects that exclude them from the dep arrays; stale callbacks silently deliver wrong letterbox data to overlay layers.
- **confirmed** — `BiomechanicsWorkbench` auto-save effect lists only `[pendingChanges]` and suppresses the lint rule; `assessmentId` is read from a stale closure, so a timer in-flight when the assessment changes fires against the wrong ID.
- **confirmed** — `GaitMetricsPanel` (legacy) reads `gaitMetrics.cadenceVal`, `.cadence`, `.oscillation`, `.tcMs`, `.tfMs`, `.legStiffness`, `.kvert` — none of which exist on the new `GaitMetrics` type. The entire metrics block silently renders `undefined`.
- **confirmed** — `BiomechanicsSessionTab` passes `<GaitStudio events={[]} fps={30} onMetricsChange={...}>` without the required `metrics`, `mass`, and `legLength` props. TypeScript build fails.
- **confirmed** — `EventTimeline` marker-drag `startFrame` fallback formula equals `timeMs` instead of frames; dragging a server-loaded event with `frameIndex: null` positions it thousands of frames off.
- **likely** — After `restoreLocalDraft`, `pendingChanges` is populated but no mechanism re-arms the auto-save debounce unless the user makes another edit, so restored drafts are silently dropped.

**Verdict**: NEEDS_CHANGES

---

## High-level view

The formula module is mathematically correct and the property-based tests are meaningful. The Morin 2005 `deltaYM` fix (`g × tc² / π²`) is applied consistently throughout the new feature. The legacy `GaitMetricsPanel`, however, was updated to import from the new module but not updated to read the new field names, so it silently shows all dashes. `JumpMetricsPanel`'s `powerZone` import is correct.

The Zustand stores are idiomatic v5. The `assessmentStore` persist partialisation correctly excludes ephemeral state. The structural concern is the draft-recovery flow: `restoreLocalDraft` lands the draft in `pendingChanges`, which normally triggers the `useEffect` auto-save debounce — this works if `pendingChanges` was `null` before the restore, but the user sees a stale checklist state that may already be on the server with no staleness check.

TanStack Query v5 is used correctly: no `onSuccess`/`onError` on `useQuery`, `refetchInterval` uses the `query` callback form, job polling stops on terminal states. The workbench invalidation on job completion is wired correctly.

Three effect dep-array issues stand out in the canvas layer: `VideoLayer` omits both output callbacks from their effects; `useGoniometry` puts `onAngleMeasured` in deps, which in `PostureStudio` is an unstable reference that causes double-fire on every measurement; `BiomechanicsWorkbench` auto-save suppresses lint warnings to hide a missing `assessmentId` dep.

`BiomechanicsSessionTab`'s lazy-loaded studio calls are type-broken: `GaitStudio` and `JumpStudio` have required props that the session tab never provides. This is a build-time error that blocks the test suite on any file that imports `BiomechanicsSessionTab`. The `apiMultitenant` test claims to assert the JWT header but only checks the URL — the header assertion was never written.

---

<details>
<summary>Issues (14)</summary>

1. **`BiomechanicsSessionTab` prop mismatch — build blocker** — `GaitStudio` requires `metrics`, `mass`, `legLength`; `JumpStudio` requires `metrics`, `mass`. Neither is passed. TypeScript compile fails. Make the props optional or read them from the assessment store inside the session tab.
2. **`GaitMetricsPanel` reads non-existent fields on new type** — `cadenceVal`, `cadence`, `oscillation`, `tcMs`, `tfMs`, `legStiffness`, `kvert` don't exist on `GaitMetrics`. Update the panel to use `cadenceStepsPerMin`, `deltaYM`, `fmaxN`, `kvertKNm`, `klegKNm`, `deltaLM`, or delete the panel if it's no longer used.
3. **`useGoniometry` double-fire on measurement** — `onAngleMeasured` is in the effect deps and is unstable at the `PostureStudio` call site, causing the effect to re-run before `clearGoniometerPoints` commits. Remove `onAngleMeasured` from deps and call it via a `useRef`; same for `clearGoniometerPoints`.
4. **`EventTimeline` drag `startFrame` formula is wrong** — `framesToMs(event.timeMs, fps) / (1000 / fps)` reduces to `event.timeMs`, not a frame index. Correct fallback: `Math.round((event.timeMs / 1000) * fps)`. Affects any event loaded from the server where `frameIndex` is `null`.
5. **`VideoLayer` stale `onLetterboxChange` / `onVideoReady`** — Both callbacks are captured in effects without being in their dep arrays. Convert to refs so overlay layers always receive current letterbox geometry without needing a video URL change to refresh.
6. **`BiomechanicsWorkbench` auto-save reads `assessmentId` from stale closure** — `assessmentId` is missing from `useEffect([pendingChanges])`. A timer in-flight when `assessmentId` changes fires the PATCH against the old assessment. Add `assessmentId` to deps and remove the `eslint-disable` comment.
7. **Draft recovery: restored draft is never auto-saved if store had existing `pendingChanges`** — If `pendingChanges` was non-null before `restoreLocalDraft` is called, the effect dep `[pendingChanges]` doesn't see a change and the timer doesn't re-arm. Clear `pendingChanges` before restoring, or call `patchAssessment.mutate` directly in the restore handler.
8. **`apiMultitenant` test: JWT header assertion is missing** — The test description says "every API call includes Authorization header with JWT" but only asserts the URL. Add `expect(req.headers["Authorization"]).toBe("Bearer mock-jwt-token")` to each property run.
9. **`FPSConfig` `parseInt("custom")` propagates `NaN`** — `handlePresetChange` runs `parseInt` on the select value; selecting "custom" (even programmatically) calls `setDeclaredFps(NaN)`, silencing all formula outputs. Guard: `if (isNaN(fps)) return;`.
10. **`useEventMarkers` module-level mutable id counter** — `let _idCounter = 0` is shared across hook instances, hot reloads, and parallel Vitest workers. Replace `genId()` with `crypto.randomUUID()`.
11. **`VideoLayer` RAF loop runs on every frame with no video loaded** — `startRAFLoop` begins unconditionally on mount; when there's no source or the page is hidden, it fires `batchDraw()` in vain. Guard on `document.visibilityState` and `video.readyState >= 2`.
12. **`BiomechanicsWorkbench` `EventTimeline` passes `totalFrames={0}` and `currentFrame={0}` hardcoded** — The canvas stores `totalFrames` and `currentFrame` in `canvasStore`, but the `EventTimeline` in the workbench is wired to literal `0`. The timeline playhead and frame-count label never update.
13. **`UILayer` text-width calculation breaks at high DPI** — `hudWidth = hudText.length * 7` and `labelWidth = labelText.length * 8` are character-count heuristics that under-size the backing rect at `pixelRatio > 1`. Use `Konva.Text.measureSize` or enforce a minimum width of at least 120 px for the HUD.
14. **`ProtocolPanel` checklist merge: draft always wins over pending** — `checklistState` merges `fromPending` then `fromDraft`, so draft overwrites pending changes made in-session if the store is reset. Low risk given `queueChange` writes both simultaneously, but the priority order should be inverted (`fromDraft` first, `fromPending` wins).

</details>

---

<details>
<summary>Details</summary>

## `useGoniometry` double-fire on measurement

The effect fires when `goniometerPoints.length === 3`, calls `onAngleMeasured?.(result, [a, b, c])`, then calls `clearGoniometerPoints()`. Both are in deps. `clearGoniometerPoints` is a stable Zustand action. `onAngleMeasured`, however, is passed from `PostureStudio` as an inline callback that recreates on every render because `onAngleCapture` is an un-memoised prop. The sequence:

```
points = [a,b,c] → effect fires → calls onAngleMeasured (ref A) → clears → points = []
→ parent renders (angle added to history) → onAngleMeasured becomes ref B
→ effect re-runs because dep changed — but goniometerPoints.length = 0 → no-op ✓
```

The no-op guard saves from a loop, but the double-clear is real: in the first render cycle before `clearGoniometerPoints` commits, `onAngleMeasured` changing causes the effect to re-run synchronously, calling `clearGoniometerPoints` again on a store that already has `[]`. This is benign on its own but masks a deeper issue: if the parent batches the angle capture and immediately adds a new point before the clear settles (fast pointer clicks), the new point is wiped. Fix: use a ref for both callbacks.

```typescript
const onAngleMeasuredRef = useRef(onAngleMeasured);
useEffect(() => { onAngleMeasuredRef.current = onAngleMeasured; });

useEffect(() => {
  if (goniometerPoints.length !== 3) { setCurrentAngle(null); return; }
  const [a, b, c] = goniometerPoints as [Point2D, Point2D, Point2D];
  const result = calcGoniometryAngle(a, b, c);
  setCurrentAngle(result.angleDeg);
  if (isRecording) { /* append to history */ }
  onAngleMeasuredRef.current?.(result, [a, b, c]);
  clearGoniometerPoints();
}, [goniometerPoints, currentFrame, isRecording]); // stable deps only
```

## `EventTimeline` drag position bug

```typescript
startFrame: event.frameIndex ?? framesToMs(event.timeMs, fps) / (1000 / fps),
```

`framesToMs` is defined as `Math.round((frames / fps) * 1000)` — it converts frames → milliseconds. Dividing that back by `1000 / fps` = `1000 / fps` gives:

```
(timeMs / fps * 1000) / (1000 / fps)
= timeMs / fps * 1000 * fps / 1000
= timeMs
```

So `startFrame` equals `event.timeMs` in milliseconds (e.g. 1500 for 1.5 s). `xToFrame` maps that against `totalFrames - 1`, so at 30 fps and 300 total frames, frame 1500 is outside the valid range and snaps to the bar's far right. The correct formula is `Math.round((event.timeMs / 1000) * fps)`.

## `VideoLayer` stale callback effects

`onVideoReady` is called inside the `loadedmetadata` handler that's registered in the first `useEffect([videoUrl, fps])`. If `onVideoReady` changes identity (e.g. because `BiomechanicsWorkbench` re-renders) the registered handler still calls the old closure. Similarly, the second effect that notifies `onLetterboxChange` has no deps array at all — it runs on every render — but the deduplication via `lastLetterboxRef` only prevents the callback from being called with duplicate data; it doesn't prevent the effect itself from running on every render. Both should use stable refs.

## `GaitMetricsPanel` field mapping

The panel was written against the old `GaitMetrics` type that had string-formatted display fields (`cadence`, `oscillation`, `tcMs`, `tfMs`, `legStiffness`, `kvert`). The new type returns raw numeric values under different names. The panel will compile only if `gaitMetrics` is typed as `any` or as the old interface. Either migrate the panel:

| Old field | New field | Conversion |
|-----------|-----------|------------|
| `cadenceVal` | `cadenceStepsPerMin` | direct |
| `oscillation` | `deltaYM * 100` | metres → cm |
| `tcMs` | `tcSec * 1000` | s → ms |
| `tfMs` | `tfSec * 1000` | s → ms |
| `legStiffness` | `klegKNm` | direct |
| `kvert` | `kvertKNm` | direct |

Or remove the panel — `GaitStudio` covers the same information with correct types.

## `BiomechanicsWorkbench` hardcoded timeline props

```tsx
<EventTimeline
  totalFrames={0}      // should be canvasStore.totalFrames
  currentFrame={0}     // should be canvasStore.currentFrame
  ...
  onSeek={(_frame) => {}}  // seek is a no-op
/>
```

The `EventTimeline` playhead, frame labels, and seek interaction are all wired to zero. The canvas `currentFrame` and `totalFrames` are available from `useCanvasStore`. The `onSeek` handler should call `seekToFrame` from the store.

## `apiMultitenant` test: missing header assertion

The test mocks `getAuthToken` to return `"mock-jwt-token"` and captures request headers. It then asserts only that URLs don't contain `organizationId`. The claimed property — "every API call includes Authorization header" — is never tested. The fix is one line per property:

```typescript
expect(req.headers["Authorization"]).toMatch(/^Bearer /);
```

</details>

---

## File map

<details>
<summary>Changed files</summary>

| File | What changed |
|------|--------------|
| `lib/formulas.ts` | New: `calcJumpMetrics`, `calcGaitMetrics` (Morin 2005 corrected), `calcGoniometryAngle`; `calcAngle` shim |
| `lib/__tests__/formulas.test.ts` | New: unit + property-based tests for all three functions |
| `lib/types.ts` | New: Drizzle-derived row types, `WorkbenchData`, `LandmarkFrame`, domain enums |
| `lib/queryKeys.ts` | New: TanStack Query key factory |
| `lib/api.ts` | New: typed `biomechanicsApiClient` with 19 endpoints |
| `lib/coordinates.ts` | New: `computeLetterbox`, `canvasToVideoSpace`, `videoToCanvasSpace` |
| `stores/canvasStore.ts` | New: Zustand v5 canvas state (tool, overlays, frame nav, zoom, goniometer points) |
| `stores/assessmentStore.ts` | New: Zustand v5 + persist (FPS, mass, leg length, draft recovery) |
| `hooks/useBiomechanicsAssessment.ts` | New: `useWorkbench`, `useJobPolling`, mutations |
| `hooks/useEventMarkers.ts` | New: event CRUD with tc/tf derivation |
| `hooks/useGoniometry.ts` | New: wraps canvasStore goniometer points, `calcGoniometryAngle` |
| `hooks/useVideoFrames.ts` | New: bridges HTMLVideoElement ↔ canvasStore |
| `VideoAnalysisCanvas/index.tsx` | New: unified Stage; tool dispatch; keyboard nav |
| `VideoAnalysisCanvas/VideoLayer.tsx` | New: HTMLVideoElement → Konva.Image with RAF loop |
| `VideoAnalysisCanvas/GoniometerOverlay.tsx` | New: in-progress + completed angle overlays |
| `VideoAnalysisCanvas/LandmarkLayer.tsx` | New: MoveNet skeleton + keypoints |
| `VideoAnalysisCanvas/UILayer.tsx` | New: HUD (frame counter, angle labels, watermark) |
| `VideoAnalysisCanvas/GaitEventMarkers.tsx` | New: vertical event lines on canvas |
| `VideoAnalysisCanvas/TrajectoryLines.tsx` | New: draggable polyline trajectories |
| `components/FPSConfig.tsx` | New: preset + custom input with Zod validation |
| `components/MetricsCard.tsx` | New: value + unit + provenance badge |
| `components/ReportActions.tsx` | New: workflow buttons (validate → PDF → sign) |
| `components/AssessmentHeader.tsx` | New: patient name + status badge |
| `components/EventTimeline.tsx` | New: frame timeline with draggable event markers |
| `components/ProtocolPanel.tsx` | New: Accordion checklist + scientific references |
| `studios/GaitStudio.tsx` | New: spring-mass UI with MetricsCards |
| `studios/JumpStudio.tsx` | New: Bosco/Sayers UI with event marking |
| `studios/PostureStudio.tsx` | New: goniometry toolbar + angle history |
| `studios/FunctionalStudio.tsx` | New: protocol selector + checklist + observations |
| `BiomechanicsWorkbench.tsx` | New: unified Tabs page, auto-save, draft recovery |
| `__tests__/FPSConfig.test.tsx` | New |
| `__tests__/MetricsCard.test.tsx` | New |
| `__tests__/ReportActions.test.tsx` | New |
| `__tests__/assessmentStore.test.ts` | New |
| `__tests__/apiMultitenant.test.ts` | New |
| `__tests__/BiomechanicsWorkbench.test.tsx` | New |
| `src/components/evolution/BiomechanicsSessionTab.tsx` | Studio imports updated; required props missing — build error |
| `src/hooks/biomechanics/useGoniometer.ts` | Import updated to `calcAngle` shim |
| `src/components/analysis/panels/GaitMetricsPanel.tsx` | Import updated; reads non-existent fields on new type — silent render failure |
| `src/components/analysis/panels/JumpMetricsPanel.tsx` | Import updated to `powerZone` |

</details>
