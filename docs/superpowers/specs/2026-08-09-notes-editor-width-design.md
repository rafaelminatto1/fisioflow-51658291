# Notes editor width and silent autosave design

## Objective

Use more of the desktop workspace for note content while keeping both navigation sidebars usable, and remove successful/local autosave text from the user interface.

## Layout

- Keep the left notes list at its current desktop width of 240–260 px.
- Keep the context sidebar at 320 px on large screens and 340 px on extra-large screens.
- Increase the note content container from `max-w-3xl` to approximately `max-w-6xl`.
- Reduce desktop horizontal padding to a compact 24–32 px instead of the current viewport-based padding.
- Preserve the existing single-column/mobile behavior and context panel stacking.
- Keep a small centered margin when the available central column exceeds the new maximum width.

## Autosave presentation

- Keep title, HTTP content projection, Yjs collaboration, offline editing, reconnection, and retry behavior unchanged.
- Do not render successful status copy such as “Tudo salvo”.
- Do not render local persistence copy such as “Salvo neste dispositivo”.
- Keep the delayed offline/error notice available after ten continuous seconds disconnected so actionable failure state remains visible.
- Reserve no unnecessary vertical space for a hidden success status.

## Accessibility and responsive behavior

- Silent successful saving must not create empty focusable controls.
- Offline/error messaging continues to use the existing live region.
- At tablet and mobile widths, retain current padding and stacked layout behavior.

## Validation

- Verify the editor is visibly wider at a 1920 px desktop viewport and remains separated from both sidebars by compact padding.
- Verify the right sidebar tabs and action buttons do not overflow because its width is unchanged.
- Verify neither “Tudo salvo” nor “Salvo neste dispositivo” appears during ordinary editing or offline local persistence.
- Verify the delayed offline warning still appears after ten seconds.
- Run focused Notes editor tests, lint the changed files, and build the production web application.
