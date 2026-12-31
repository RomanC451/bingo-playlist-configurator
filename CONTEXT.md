# Bingo Playlist Configurator — Domain Context

This document defines the vocabulary used across the codebase. Prefer these terms in code, UI copy, and discussions.

## Core entities

### Team
A group that owns bingo sessions. Users can belong to multiple teams.

### TeamMember
A user's membership on a Team. Role is `ADMIN` or `MEMBER`.

- **ADMIN** — manage members, delete sessions
- **MEMBER** — propose clips, vote, import playlists, play uploaded clips

### SpotifyConnection
OAuth tokens for one Spotify account linked to a Team. Team admins connect, switch, or disconnect. All members use the team account to import playlists. Playback uses **UploadedAudio**.

### BingoSession
A Spotify playlist import plus its track list. Belongs to one Team. Created by a User (`userId`).

### Track (`TrackClip`)
A song in a session (metadata + position). The `startMs` / `endMs` on the track are the **DefaultClip** only — not the canonical playback range when votes exist.

### ClipProposal
One team member's suggested `startMs` / `endMs` for a Track. At most one proposal per member per track.

### ClipVote
A member's single vote for one proposal on a track. Enforced unique per `(trackClipId, userId)`.

### WinningProposal
Computed at playback time: the proposal with the most votes; ties break to the earliest `createdAt`. Used for playback when any votes exist.

### DefaultClip
Fallback range on a Track when no votes exist: `startMs` (typically `0`) through `endMs` (typically `defaultClipDurationMs` capped by track duration). Set on playlist import.

### TrackClipReview
A per-user OK / Not OK verdict on a track's current playback clip. One row per `(trackClipId, userId)`. Bound to the `versionId` reviewed (`null` = **DefaultClip**). A review is **stale** when playback resolves to a different `versionId` — the track re-enters that user's review queue.

- **OK** — clip is acceptable; clears `needsAttention` only if this user flagged it
- **Not OK** — clip needs work; sets `needsAttention` with optional comment

### ClipGuess
An anonymous visitor's single locked guess for which **Track** (`TrackClip`) a heard clip belongs to. One row per `(sessionId, guestId, trackClipId)`. Correct when `guessedTrackClipId === trackClipId`.

### ClipGuessGuest
Opaque ID stored in the visitor's browser (`localStorage`), not a **User**. Used to resume ClipGuess progress across visits.

### Guess share link
A token-gated public URL (`/guess/[shareToken]`) scoped to one **BingoSession**. Team admins enable, disable, or rotate the token. Playback requires **UploadedAudio** on the heard clip.

### Ambassador
A person who promotes an event. Ambassadors start at `/ambassador`, create an account at `/ambassador/register`, sign in at `/ambassador/login` with a password or Google, choose a unique code, and submit the actions in the ambassador rules. A new account is active immediately. Points come only from approved actions.

The signed-in ambassador pages are one route per tab: `/ambassador/overview`, `/ambassador/ranking`, and `/ambassador/rules`. Browser Back moves between tabs without signing the ambassador out.

### Ambassador action
One logged promotion: a share, story repost, own story, own post, reel, or a participant who registered with the ambassador code. Social actions need a screenshot and stay pending until an organizer approves them.

### UploadedAudio
An audio file stored in AWS S3 for a **Track** (`TrackClip`). Required for edit, review, and guess preview. Upload only files you have rights to use.

### SessionAudioUpload
Bulk MP3 upload flow on the **BingoSession** edit page: select files → review dialog → assign every **Track** → submit to S3. Replaces per-track upload UI.

### AudioFileAssignment
Mapping of a local MP3 file to a **Track** during **SessionAudioUpload**, either from fuzzy filename matching or manual selection in the review dialog.

## Access rules

- Session access requires membership on the session's Team.
- **ClipGuess** is public via an enabled guess share link; no account required.
- Spotify credentials are per-team (`SpotifyConnection` on Team). Team admins link one shared account; any member can import playlists with it.
- Edit, review, guess preview, and live playback require **UploadedAudio** on each **Track**.
- **ClipGuess** public audio streams require a valid share token and guest id; uploaded audio is proxied through the app (S3 bucket stays private).
- Team join is admin-only: add member by email (no accept flow).
- **Ambassador** accounts are separate from team users. An ambassador session cannot open the organizer app, and a team session cannot open the ambassador pages.
- Ambassador action review is limited to owners and admins of the first team. Set `AMBASSADOR_ORGANIZER_EMAILS` to allow only those accounts instead. Creating another team does not grant review access.
- Anyone can create an ambassador account. Organizers do not approve signups.
- Ambassador actions are reviewed in the organizer app before points count. An ambassador score includes every approved action, and the ambassador pages do not show editions.
- A participant credit must match an imported participant on that edition, and each participant can be credited once.
- Replacing an edition workbook also requires ambassador review access, because that replace removes participant credits.
- Push notifications go to browsers that turned them on. Organizers (the same accounts that can review ambassador actions) get one for a new ambassador signup, a new submitted activity, and an ambassador reaching a checkpoint. An ambassador gets one, in Romanian, when an activity of theirs is approved and when they reach a checkpoint. Each checkpoint (Susținător, Promotor, Ambasador) is announced once per ambassador, even if points later drop and rise again. Signing out removes that browser's subscription.
- Resetting an ambassador password ends the earlier ambassador sessions.
- Google sign-in for ambassadors uses `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` and a separate callback from organizer login. An organizer Google session does not sign an ambassador in, and an ambassador Google session does not sign an organizer in.

## Bootstrap

After schema changes, run:

```bash
npm run db:push
npm run db:bootstrap-teams
```

This creates a personal team for each existing user and assigns orphan sessions.
