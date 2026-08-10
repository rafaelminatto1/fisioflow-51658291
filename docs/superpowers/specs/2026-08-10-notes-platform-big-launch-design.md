# FisioFlow Notes Platform — Big Launch Design

## Goal

Deliver one coordinated product launch for the desktop experience, iPhone 15 app, and iPad 10 app. The launch combines a Notion-style block editor, Evernote-style capture and organization, Obsidian-style knowledge linking, clinical productivity, contextual AI, and secure offline work for trusted devices.

The desktop product remains the existing React/PWA application. The mobile products are native iOS/iPadOS applications built with Expo/React Native, sharing domain types, validation, API clients, sync protocols, and the design language with the web product while using platform-specific interaction patterns.

## Product principles

- Computer organizes: dense navigation, three-panel knowledge work, keyboard shortcuts, graph exploration, bulk operations.
- iPhone captures: fast note creation, camera/scanner, audio, dictation, share sheet, one-handed review.
- iPad attends and creates: split view, keyboard, Apple Pencil, full editor, patient context, and attachments.
- One content model and one permission model across all platforms.
- Clinical data is never treated as ordinary cache data: offline access requires a trusted device, local encryption, Face ID/passcode, expiry, revocation, auditability, and explicit organization policy.
- A single public launch is supported by internal milestones, feature flags, migrations, staged TestFlight builds, and rollback switches.

## Scope

### Editor and capture

- Block types: paragraphs, headings, lists, checklists, tables, columns, callouts, quotes, code, dividers, toggles, images, files, audio, video, embeds, equations, and signatures where clinically permitted.
- Slash commands, block drag-and-drop, keyboard shortcuts, paste cleanup, markdown shortcuts, inline links, mentions, and `[[note]]` links.
- iPhone quick capture with scanner, camera, audio, dictation, share extension, and offline draft queue.
- iPad split view, Apple Pencil drawing/annotation, keyboard support, drag-and-drop attachments, and patient context side panel.

### Organization and knowledge

- Spaces, notebooks, nested pages, favorites, shortcuts, archive, inbox, hierarchical tags, aliases, properties, templates, and saved searches.
- Backlinks, unlinked mentions, local/global graph, map of content, relation types, and links among notes, patients, sessions, tasks, appointments, and documents.
- Full-text search over titles/content; OCR indexing for permitted documents and images; semantic search filtered by organization and capabilities.
- Importers for Markdown/Obsidian folders, Notion export, and Evernote ENEX; exporters for Markdown, HTML, PDF, ZIP attachments, and portable JSON metadata.

### Clinical productivity and collaboration

- Templates by specialty and workflow, tasks inside notes, reminders, agenda links, patient/session links, attachments, comments, mentions, presence, cursors, granular access, revision history, restore, and conflict indicators.
- AI actions: summarize, extract tasks, suggest links/tags, classify content, answer questions over authorized notes, and produce draft structures. AI output is explicitly labeled as draft and never silently changes official clinical records.

### Secure offline

- Trusted-device enrollment, device list, last-seen timestamp, expiry, remote revoke, local lock, and cache wipe.
- Encrypted SQLite database for note content, structure, tags, links, search index, pending operations, and attachment metadata.
- Key encryption/wrapping through iOS Keychain/Secure Enclave-backed access controls; Face ID with passcode fallback and `NSFaceIDUsageDescription`.
- Offline operation queue with idempotent operation IDs, retry/backoff, ordering, tombstones, conflict preservation, and a visible recovery center for unresolved sync items.
- Clinical offline data requires organization opt-in and the existing role/capability scope. Every offline read, unlock, export, revoke, and wipe is auditable.

## Architecture and data flow

### Shared contracts

Create shared packages for note entities, block schemas, validation, capability names, sync envelopes, error codes, and import/export formats. Web and native clients must not duplicate tenant or permission rules.

### Server source of truth

- Postgres/Drizzle stores note metadata, projections, properties, relations, permissions, revisions, favorites, mentions, tasks, attachments, device registrations, and sync checkpoints.
- Durable Objects + Yjs remain the real-time document layer for active collaborative sessions.
- Every mutation receives an idempotency key and records actor, organization, device, base version, operation type, and audit metadata.
- HTML/text/search projections are generated from canonical document state and indexed asynchronously through the existing queues/search infrastructure.
- R2 stores encrypted media and document objects behind short-lived authorized URLs.

### Client synchronization

1. Client opens a note from local encrypted storage immediately when policy permits.
2. Client refreshes its signed device lease and requests a sync session.
3. Pending local operations upload with idempotency keys and base checkpoints.
4. Server acknowledges accepted operations, returns remote operations/tombstones, and reports conflicts without dropping either version.
5. Client applies remote operations transactionally, updates projections/search, and advances its checkpoint.
6. Reconnect, app foreground, network recovery, and background task execution all trigger bounded sync attempts.

Text conflicts use Yjs/CRDT merge. Scalar properties use field-level version checks. Deletes are tombstones until all active checkpoints pass the retention window. Attachments use resumable upload/download state and checksum validation.

## Security and LGPD controls

- Every new table includes `organizationId`, tenant RLS, indexes, and capability checks.
- Sensitive reads/writes, offline unlocks, device registration/revocation, exports, imports, AI requests, and attachment access write audit events.
- Patient clinical data remains subject to consent, professional scope, retention, anonymization, and right-to-access/export policies.
- Local encryption keys never enter application logs, analytics, URLs, or ordinary AsyncStorage. AsyncStorage is reserved for non-sensitive preferences only.
- App logout revokes tokens and locks local clinical data; admin revoke invalidates the device lease and causes wipe at next contact.
- Screenshots, app-switcher previews, clipboard behavior, and share extensions are restricted for protected clinical screens where iOS permits.
- Feature flags can disable clinical offline, AI, imports, or sharing independently if an incident occurs.

### Capability matrix and enforcement boundary

Capabilities are defined per organization and evaluated at request time and replay time:

| Area | Example capabilities |
| --- | --- |
| Notes/blocks | `note:view`, `note:create`, `note:edit`, `note:finalize`, `note:amend` |
| Clinical links | `clinical:read`, `clinical:link`, `clinical:export` |
| Knowledge | `knowledge:read`, `knowledge:edit`, `knowledge:graph` |
| Attachments/OCR | `attachment:view`, `attachment:upload`, `attachment:ocr` |
| Search/AI | `search:full_text`, `search:semantic`, `ai:query` |
| Sharing/export | `note:share`, `note:export`, `patient:export` |
| Offline | `offline:request`, `offline:clinical`, `device:revoke` |

The same capability check runs in HTTP routes, Durable Object ticket issuance, every sync-operation replay, projection/index generation, graph expansion, OCR/AI retrieval, attachment URL creation, and export jobs. Revocation invalidates leases, marks cached records for wipe, invalidates index visibility, and is covered by cross-tenant and post-revocation tests.

### Trusted-device and key lifecycle

Enrollment requires a fresh authenticated session, explicit organization policy approval, device-generated key material, platform attestation where available, and a short-lived server lease bound to user, organization, device key, and monotonic counter. Leases reject replayed counters and are renewed only while online. Local database keys are wrapped by Keychain/Secure Enclave access controls; key rotation creates a new wrapped key and re-encrypts in bounded transactions. iCloud backup is excluded.

Failed biometric/passcode attempts trigger platform lockout and local key backoff. Logout locks immediately. Remote revoke is guaranteed only when the device next reaches the service; until then, local access is blocked by the expired lease and the key is wiped when policy permits. Reinstall/device migration requires a new enrollment and never exports clinical keys. Offline audit events are append-only, hash-chained, bounded, and uploaded with integrity checks; overflow locks protected writes instead of silently dropping evidence.

### Clinical record integrity

Official evolution records and signed/finalized clinical notes are immutable. Corrections use an authenticated amendment/addendum with author, professional identity/CREFITO, legal timestamp, reason, and link to the original. Yjs collaboration is disabled after finalization; a stale client cannot merge into a finalized record. Conflicts produce an amendment review item, never a silent merge. Draft knowledge notes may merge normally.

### LGPD implementation rules

Each sensitive offline feature records lawful basis, consent state, policy version, retention class, and legal hold. Clinical records follow the applicable 20-year retention requirement; deletion requests produce an audited export and anonymization workflow where legal retention prevents deletion. Export is a versioned JSON/HTML/PDF/attachment archive with provenance and checksum. AI requests use the minimum authorized fields, no provider training retention, explicit processor configuration, and redacted analytics. Audit delivery has retry, D1 retention policy, offline integrity verification, and an incident alert when delivery cannot be completed.

### Search and projection privacy

Every full-text, OCR, semantic, backlink, graph, and AI query applies tenant and capability filters at query time, even when an index is stale. Permission changes emit invalidation events; stale entries are hidden immediately and re-indexed asynchronously. Tests prove a revoked user receives no result, graph edge, backlink, OCR text, embedding match, or AI context after revocation.

## Native application plan

- Expo SDK 55 / React Native with native stack and tabs, platform-safe areas, native menus/modals, `expo-image`, virtualized lists, and stable callbacks.
- Keep native-only dependencies inside the mobile app package; share only platform-neutral packages.
- EAS production builds, TestFlight internal and external groups, App Store metadata, privacy manifests, encryption declarations, Face ID usage text, background modes, share extension, and deep-link configuration.
- iPhone 15 and iPad 10 device matrix covering portrait/landscape, keyboard, Pencil, Dynamic Type, reduced motion, poor network, interrupted upload, locked device, expired lease, and revoked device.

## UX improvements identified from production review

- Keep the note editor visually close to both sidebars with a stable max width and no success-state text noise.
- Replace hidden/ambiguous status indicators with actionable offline/error states only.
- Add command palette, recent/favorite shortcuts, breadcrumbs, quick capture, and contextual empty states.
- Use progressive disclosure for advanced graph, properties, revisions, permissions, and AI controls.
- Keep clinical context visible without forcing the user to leave the editor.
- Add undo/recovery center for destructive operations and a clear “pending sync” queue when relevant.
- Measure task completion, time-to-first-note, capture-to-save latency, sync recovery, search success, and accidental navigation/overflow through privacy-safe product analytics.

## Delivery and release gates

The public release is one coordinated launch, but implementation proceeds behind flags in these internal gates:

1. Shared model, editor blocks, permissions, audit schema, and sync protocol.
2. Desktop editor/organization/graph/import-export and server projections.
3. Native shell, authentication, trusted-device enrollment, encrypted local database, and offline read/write.
4. Capture features, attachments/OCR/audio, background sync, and conflict recovery.
5. Clinical templates, collaboration, AI controls, and cross-platform parity.
6. Data migration/import rehearsal, accessibility, performance, security, TestFlight, disaster recovery, and production canary.
7. Public launch with kill switches, rollback builds, support runbooks, and post-launch monitoring.

### Launch parity and go/no-go criteria

P0 for launch: authenticated note create/edit/read, trusted-device enrollment, encrypted clinical offline, reconnect sync, permissions/revocation, patient/session links, attachments, search, templates, revisions/amendments, and production recovery. P1: graph visualization, OCR, audio transcription, importers, advanced AI, and share extension; P1 may remain flag-controlled without blocking the launch.

The parity matrix records each P0/P1 feature for desktop, iPhone 15, and iPad 10, with an explicit native adaptation or “not applicable” decision. Launch targets are: 99.5% successful sync operations, 99.9% API availability, crash-free sessions ≥99.5%, p95 note-open <2 seconds online and <500 ms from local cache, bounded local queue ≤500 MB, attachment retry without duplication, zero authorization leakage, and zero unresolved P0 security findings. A 24-hour canary, migration reconciliation ≥99.99%, tested restore RPO ≤15 minutes/RTO ≤1 hour, security/LGPD sign-off, and support escalation owner are required before public release. Rollback decisions are made at the canary checkpoint; destructive schema changes use expand/contract migrations and backup verification.

## Validation requirements

- Unit, property, API, RLS, audit, migration, import/export, and sync protocol tests.
- Web E2E at 1,024/1,280/1,920 px; iPhone 15 and iPad 10 simulator/device E2E.
- Offline tests with airplane mode, process kill, clock skew, duplicate operations, partial uploads, revoked device, and corrupted local database.
- Collaboration tests with two browsers plus native client, concurrent text edits, scalar conflicts, delete/recreate, and reconnect.
- Security tests for tenant isolation, capability escalation, key leakage, screenshot/clipboard protections, expired leases, and audit completeness.
- Security adversarial tests for stale/replayed/forged operations, lease theft, key rotation, audit tampering, search leakage, attachment MIME spoofing/malware, deep-link/share-extension leakage, app upgrade/downgrade, low storage, and suspended background tasks.
- Clinical integrity tests for finalization, signatures, amendments, CREFITO identity, legal timestamps, and blocked merges.
- Import tests for dry-run preview, mapping/provenance, duplicates, unsupported features, encrypted archives, size/rate limits, resumability, rollback, and reconciliation.
- Accessibility target is WCAG 2.2 AA on web plus VoiceOver, Switch Control, keyboard-only navigation, focus/rotor order, contrast, Dynamic Type at largest size, reduced motion/transparency, and Pencil/keyboard alternatives on both iPad orientations.
- Production smoke test: login, create/edit note, close browser/app, reopen, verify title/body, attach media, open a board and create a task, search, revoke a test device, and confirm API health.

## Out of scope for the first public launch

- Android native app.
- Arbitrary third-party plugin runtime inside clinical notes.
- End-to-end encrypted server-blind collaboration (incompatible with current server-side projections/search/AI without a separate design).
- Unrestricted clinical offline access on unmanaged devices.
