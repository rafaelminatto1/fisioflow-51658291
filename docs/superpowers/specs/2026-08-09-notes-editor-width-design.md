# Notes editor width and silent autosave design

## Objective

Use more of the desktop workspace for note content while keeping both navigation sidebars usable, and remove successful/local autosave text from the user interface.

## Layout

- Keep the left notes list at its current desktop width of 240–260 px.
- Keep the context sidebar at 320 px on large screens and 340 px on extra-large screens.
- Increase the note content container from `max-w-3xl` to exactly `max-w-6xl` (72 rem / 1,152 px at the default root size).
- Use `px-5` below 640 px and `sm:px-8` from 640 px upward, replacing the current `sm:px-10 lg:px-[clamp(2.5rem,6vw,7rem)]` padding.
- Preserve the existing single-column/mobile behavior below the `lg` breakpoint (1,024 px) and context panel stacking.
- Keep a small centered margin when the available central column exceeds the new maximum width.

## Autosave presentation

- Keep title, HTTP content projection, Yjs collaboration, offline editing, reconnection, and retry behavior unchanged.
- Do not render successful status copy such as “Tudo salvo”.
- Do not render local persistence copy such as “Salvo neste dispositivo”.
- Remain completely silent during the first 10 seconds of a disconnection.
- At 10 seconds continuously disconnected, show the existing offline warning copy and announce it through the existing live region.
- Clear the offline warning immediately after reconnection. A true save error remains governed by the existing error state independently of the disconnection timer.
- Reserve no unnecessary vertical space for a hidden success status.

## Accessibility and responsive behavior

- Silent successful saving must not create empty focusable controls.
- Successful and local-device saves must produce neither visible copy nor a live-region announcement.
- Delayed offline and true error messaging continue to use the existing live region.
- At tablet and mobile widths, use the newly specified `px-5`/`sm:px-8` padding while retaining the existing stacked layout behavior.

## Validation

- Verify the editor is visibly wider at 1,024 px, 1,280 px, and 1,920 px desktop viewports and remains separated from both sidebars by 32 px padding.
- Verify the right sidebar tabs and action buttons do not overflow because its width is unchanged.
- Verify there is no page-level horizontal scrolling or sidebar/editor overlap at those desktop widths.
- Verify the context panel still stacks and uses 20 px padding at 639 px, then uses 32 px padding from 640 px until the desktop grid starts at 1,024 px.
- Verify neither “Tudo salvo” nor “Salvo neste dispositivo” appears during ordinary editing or offline local persistence.
- With fake timers, verify the offline warning is absent before 10 seconds, visible and announced at 10 seconds, then cleared after reconnection.
- Verify successful/local saves create no live-region text.
- Run focused Notes editor tests, lint the changed files, and build the production web application.
