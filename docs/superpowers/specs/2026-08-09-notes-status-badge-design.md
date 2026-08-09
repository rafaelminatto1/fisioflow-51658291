# Notes Rich Text Editor Status Badge Design

## Overview
The current `NotesRichTextEditor` displays a static status bar at the top indicating the collaboration status ("Colaboração ativa") and the save status ("Tudo salvo"). This constant visibility takes up vertical space and creates unnecessary visual noise when the system is in a healthy, steady state (saved and connected).

## Goal
Improve the UX by hiding the status indicators when everything is functioning normally, freeing up vertical space for the text editor, and preventing UI layout shifts (jumping) when the status changes.

## Design Decisions

### 1. Floating Badge UI
- We will replace the static top bar (`div.min-h-10.border-b`) with a floating badge.
- The badge will be positioned absolutely in the top-right corner over the rich text editor (`absolute top-2 right-2`).
- It will have a pill-like design (Tailwind: `bg-white/90 backdrop-blur shadow-sm border border-slate-200 rounded-full px-3 py-1.5 flex items-center gap-2 text-xs z-10`).
- An animation (`animate-in fade-in slide-in-from-top-1`) can be used to make it appear smoothly.

### 2. Visibility Rules
The badge will **ONLY** be rendered when there is active work or an issue. 

It will be **HIDDEN** if both of the following conditions are met:
- `collaborationStatus` is `'connected'` or `'idle'`
- `saveStatus` is `'saved'`

It will be **VISIBLE** if:
- The note is saving (`saveStatus === 'saving'`)
- There is a save error (`saveStatus === 'error'`)
- There are unsaved changes (`saveStatus === 'unsaved'`)
- The collaboration is connecting (`collaborationStatus === 'connecting'`)
- The collaboration is disconnected/error (`collaborationStatus === 'disconnected' || collaborationStatus === 'error'`)

### 3. Avoiding Layout Shifts
By using absolute positioning inside a relative container (`section` or a wrapper `div` around the `RichTextEditor`), the text content will not be pushed down when the badge appears. The text will flow naturally behind the badge.

## File Modifications
- `src/components/notes/NotesRichTextEditor.tsx`:
  - Update the wrapping `section` to have `relative` positioning.
  - Remove the existing flex container that holds the statuses.
  - Add logic to compute a boolean `shouldShowStatus`.
  - Render the new absolute positioned badge only if `shouldShowStatus` is true.

## Testing & Validation
- Type in the editor: ensure the badge appears displaying "Salvando alterações" and smoothly disappears when it returns to "Tudo salvo".
- Turn off network (simulate offline): ensure the badge appears with the offline/disconnected warning.
- Verify that the text cursor or typed text does not jump up/down when the badge appears/disappears.
