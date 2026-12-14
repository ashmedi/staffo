# 09. Worker profile photo

> Changed by [iteration 11](11-my-shifts-and-tabs.md): the photo screen is opened from the Profil tab.

Status: **implemented, manual check pending** (2026-12-10). It needs a **new development build**, see section 4.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `03`, `06`, `07`.

## 1. Goal

A worker can add an **optional profile photo**. Employers see it on the worker cards in search results and on their invitation rows, including accepted rows with the contact. Workers without a photo get a placeholder with the first letter of their first name (called "initials" below). The photo can be replaced or removed at any time.

## 2. Backend prerequisites (not part of this iteration)

Apply `supabase/migrations/20261210210000_worker_avatars.sql`. It adds:
- `worker_profiles.avatar_path` (written only through RPCs);
- the **private** Storage bucket `avatars` (JPEG only, at most 1 MB) with policies: a user writes and deletes only inside their own folder `<user id>/`; reading follows the same rule as the worker's other data (the worker, a verified employer for visible workers, or a company that has a match with the worker);
- RPCs `set_avatar`, `remove_avatar`, `get_worker_avatars`.

Then regenerate `types/database.ts`. If the functions or the bucket are missing, stop and tell the user.

### RPC contract

- **`set_avatar(p_path)`**: the file must already be uploaded. `p_path` must be `<own user id>/<file name>.jpg` (file name: letters, digits, `_`, `.`, `-`, up to 80 characters). Returns the **previous path** (text) or `null`; the app deletes that old file. Errors: `not_authenticated`, `invalid_path`, `file_not_found`, `profile_not_found` (no worker profile yet).
- **`remove_avatar()`**: clears the photo. Returns the previous path or `null`. Errors: `not_authenticated`, `profile_not_found`.
- **`get_worker_avatars(p_worker_ids)`**: up to 100 ids; returns a JSON object `{ "<worker id>": "<path>" }`. Workers without a photo, or whom the caller may not see, are left out. Errors: `not_authenticated`, `too_many`.

### Storage rules the app relies on
- Upload to `avatars/<user id>/<file>.jpg` with content type `image/jpeg`. Another folder, another type or more than 1 MB is rejected by Storage.
- The bucket is private: the app shows photos through **signed URLs** created with `createSignedUrls` (valid 1 hour). A signed URL is only issued if the caller may read the file.

## 3. Scope

### 3.1 Worker: add, replace, remove
- On the worker home (iteration 3, section 3.4) the profile summary shows a large **`Avatar`** (photo or initials) with a small edit badge. Tapping it opens `(app)/photo.tsx` (a simple screen, not a wizard step; the wizard is unchanged).
- `photo.tsx` shows the current photo and actions: **"Z galerii" / "Choose from gallery"**, **"Zrób zdjęcie" / "Take a photo"**, and, when a photo exists, **"Usuń zdjęcie" / "Remove photo"** (with a confirmation dialog).
- A short note above the actions: **"Twoje zdjęcie będą widzieć pracodawcy."** (placeholder wording, see section 9).
- **Picking:** `expo-image-picker` with images only, `allowsEditing: true` and a 1:1 aspect (square crop). Gallery needs no extra permission on current Android (system photo picker); the camera asks for permission when used. A cancelled picker is not an error. A denied camera permission shows a message with "Otwórz ustawienia" (`Linking.openSettings()`).
- **Processing:** `expo-image-manipulator`: crop to the centre square if the picker did not return a square, resize to at most 512 px (never upscale), save as JPEG with quality 0.8. If the result is over 1 MB, compress once more at quality 0.6; if it is still too large show `photo.errors.tooLarge`.
- **Upload sequence:**
  1. upload to `avatars/<user id>/avatar-<timestamp>.jpg` (content type `image/jpeg`, no upsert). The `ArrayBuffer` is decoded from the base64 output of the image manipulator, and anything that is not a JPEG is refused (reading the saved file with `fetch` failed on a real phone);
  2. call `set_avatar(path)`;
  3. delete the previous file returned by `set_avatar` (best effort, errors only logged without the path);
  4. update the caches.
  If step 2 fails after a successful upload, try to delete the new file (best effort) and show the error.
- **Remove:** `remove_avatar()`, then delete the returned file (best effort).
- While uploading: a progress indicator on the avatar, all actions disabled, no double submit. States: idle, processing, uploading, success (back to the home screen with the new photo), error with retry.
- The worker's own photo is read through `get_worker_avatars([own id])` like everyone else's (the backend lets a worker see their own).

### 3.2 `Avatar` component
`components/ui/Avatar.tsx`: props `uri?`, `name`, `size` (`sm` 40, `md` 56, `lg` 96), round, `expo-image` with a short fade-in and memory-disk caching, fallback to a circle with the first letter of the first name on a neutral surface colour. Accessibility label: the person's first name (for example "Zdjęcie: Michał"); the placeholder is not announced as a photo. The image has a fixed size so lists do not jump when it loads.

### 3.3 Where employers see photos
- **Worker cards** in search results (`requests/[id]/workers.tsx`, iteration 6): `Avatar` `md` at the top left of the card.
- **Invitation rows** on the request details (iterations 6 and 7): `Avatar` `sm` next to the first name; the accepted rows with contact keep it.
- The matching workers screen, the invitation list and the contacts view get their photos with **one** `get_worker_avatars` call for the visible worker ids (up to 100), then one `createSignedUrls` call.
- No photo is shown to workers about employers or other workers.
- No enlarged view in this iteration.

### 3.4 Data layer
- `features/avatars/schemas.ts`: Zod schemas (the avatars object, the previous-path result).
- `features/avatars/api.ts`: `getWorkerAvatars(ids)`, `signAvatarUrls(paths)`, `uploadAvatar(userId, file)`, `setAvatar(path)`, `removeAvatar()`, `deleteAvatarFile(path)`. Storage calls live here (and only here).
- `features/avatars/processing.ts`: `prepareAvatar(uri)` (resize and compress, returns the file and its size); pure decision helper for the size fallback.
- `features/avatars/hooks.ts`: `useAvatarUrls(workerIds)` returning a map `workerId -> signed URL`; `useSetAvatar`, `useRemoveAvatar`.
- Query key `['avatars', sortedIds]`; `staleTime` 45 minutes (URLs live 1 hour); refetch when the app returns to the foreground only if stale. After a successful set or remove, invalidate `['avatars']`.
- Sign-out clears the cache (already handled).
- Never log photo paths or signed URLs.

## 4. Libraries and build

Add with `npx expo install`: `expo-image-picker`, `expo-image-manipulator`, `expo-image`. Add the `expo-image-picker` config plugin to `app.json` with Polish permission texts for camera and photos, and the microphone permission turned off (check the plugin options in the docs for the installed version). These contain native code, so **a new development build is required** (`eas build --profile development --platform android`). Report the installed versions.

## 5. Out of scope

Employer or company logos, an enlarged photo view, report-a-photo or automated moderation, face detection, background removal or filters, several photos, photo galleries, photos in push notifications, a separate consent record for the photo, cleanup of orphaned files (a scheduled job later), deleting photos together with the account (account deletion is not built yet), photos for workers on other workers' screens, web support.

## 6. Error mapping

| Code or situation | Message key | Behaviour |
|---|---|---|
| `invalid_path`, `file_not_found` | `photo.errors.upload` | message, retry possible (an app bug if repeated) |
| `profile_not_found` | `photo.errors.noProfile` | message; send the worker to finish the profile wizard |
| `too_many` | `common.errors.unknown` | message (a bug) |
| Storage: file too large or wrong type | `photo.errors.tooLarge` | message |
| Storage: not authorised | `photo.errors.upload` | message |
| camera permission denied | `photo.errors.camera` | message with "Otwórz ustawienia" |
| picker cancelled | none | stay on the screen |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | message, keep the screen |
| signed URL or image load fails (employer side) | none | show the initials placeholder |
| anything else | `common.errors.unknown` | message |

## 7. i18n

New namespace: `photo`. Provide `pl` and `en`; Polish is the reference.

| Key | PL | EN |
|---|---|---|
| `photo.title` | Zdjęcie profilowe | Profile photo |
| `photo.add` | Dodaj zdjęcie | Add a photo |
| `photo.fromGallery` | Z galerii | Choose from gallery |
| `photo.takePhoto` | Zrób zdjęcie | Take a photo |
| `photo.remove` | Usuń zdjęcie | Remove photo |
| `photo.confirmRemove` | Usunąć zdjęcie? | Remove the photo? |
| `photo.note` | Twoje zdjęcie będą widzieć pracodawcy. | Employers will see your photo. |
| `photo.uploading` | Wysyłanie… | Uploading… |
| `photo.label` | Zdjęcie: {{name}} | Photo: {{name}} |
| `photo.errors.tooLarge` | Zdjęcie jest za duże. Wybierz inne. | The photo is too large. Choose another one. |
| `photo.errors.camera` | Brak dostępu do aparatu. | No access to the camera. |
| `photo.errors.upload` | Nie udało się wysłać zdjęcia. Spróbuj ponownie. | Could not upload the photo. Try again. |
| `photo.errors.noProfile` | Najpierw uzupełnij profil. | Complete your profile first. |

The agent completes the rest (added: `photo.change`, `photo.cancel`, `photo.openSettings`). The user reviews Polish copy.

## 8. Acceptance criteria

1. A worker can add a photo from the gallery or the camera; it appears on the worker home. It is square, JPEG, at most 1 MB.
2. A worker can replace the photo; the old file is deleted from Storage (verify in the dashboard). A worker can remove the photo after confirmation; the initials come back.
3. Without a photo, workers and employers see the initials placeholder everywhere.
4. A verified employer sees the photo on the worker cards, on invitation rows and in the accepted view; a failed image falls back to initials.
5. Photos load through signed URLs; the bucket is private (a direct public URL of a file does not work).
6. A user who may not see the worker (another worker, an unverified employer) cannot get a signed URL for the file.
7. Photos of a worker whose profile is hidden are not shown to employers who have no match with them.
8. A cancelled picker, a denied camera permission and an upload failure each leave the app in a sensible state with a message where needed; no double uploads.
9. No photo paths or URLs in logs.
10. All text in Polish and English; layouts do not jump while photos load; works on a small phone.
11. `npx tsc --noEmit`, `npx expo lint`, `npx jest` pass.

## 9. Tests

**Automated (Jest + RNTL, mocked picker, manipulator and Supabase):**
- `Avatar`: photo, initials fallback, image error fallback, accessibility label.
- `processing`: size decision helper (under limit, needs a second pass, still too large).
- Hooks: `useAvatarUrls` makes one RPC call and one sign call for many ids, returns a map, handles missing entries; set and remove invalidate `['avatars']`.
- Photo screen: gallery flow success (upload, `set_avatar`, old file deleted), failure after upload deletes the new file, remove with confirmation, cancelled picker, camera denied.
- Worker card and invitation row: show the avatar when the map has an entry, otherwise initials.
- Error mapping: each row of section 6.

**End-to-end:** Maestro cannot drive the system photo picker. Add `.maestro/worker-photo-placeholder.yaml` only: the worker home shows the avatar with the edit badge and the photo screen opens. `testID`s: `avatar-edit`, `photo-gallery`, `photo-camera`, `photo-remove`.

**Manual checklist (development build, physical Android phone):**
- [ ] New dev build installed (section 4).
- [ ] Add a photo from the gallery: it appears on the worker home.
- [ ] Take a photo with the camera: it replaces the previous one; in the Supabase dashboard, Storage, `avatars/<user id>/` holds only the new file.
- [ ] As a verified employer with a matching request: the photo appears on the worker card; a worker without a photo shows initials.
- [ ] Invite the worker: the photo is on the invitation row; after acceptance also in the contact view.
- [ ] Remove the photo: initials return on the employer's screen after a refresh.
- [ ] Hide the profile (visibility switch off) and sign in as an employer without a match: the worker (and photo) is not found.
- [ ] In Studio SQL, or with another test account, try to read the file: as another worker and as an unverified employer it must fail. A public URL (`.../storage/v1/object/public/avatars/...`) must not work.
- [ ] Try uploading a huge photo: the app compresses it; a forced oversize shows the message.
- [ ] Airplane mode during upload: network message, the old photo stays.
- [ ] Deny the camera permission: message and "Otwórz ustawienia".
- [ ] Polish and English complete.

## 10. Decisions (2026-12-10)

| Topic | Decision |
|---|---|
| Visibility | Verified employers, in search results and in contexts where they already see the worker (invitations, accepted matches) |
| Storage | Private bucket, signed URLs valid for 1 hour, one file per worker (old files deleted on replace) |
| Where to add | A button on the worker home opening a photo screen; the profile wizard stays unchanged |
| Sources | Gallery and camera |
| Image rules | Square crop, 512 px, JPEG, at most 1 MB |
| Moderation | None in the MVP; inappropriate photos are removed manually (set `avatar_path` to null and delete the file in Studio) |
| Enlarged view | No |
| Checks | No face or quality detection |
| Employer logo | Out of scope |
| Privacy | A short note on the photo screen (placeholder wording); no separate consent record |

**Known limitations**
- The note about employers seeing the photo is placeholder text until the legal texts exist.
- If a photo upload succeeds but the later cleanup fails, an orphaned file can remain in Storage. A cleanup job comes later.
- Photos are not deleted when an account is deleted (account deletion is not built yet); it must be handled when it is.
- Storage policies could not be tested with the local SQL harness. They were checked against a stubbed Storage schema only, so the manual checklist above is essential.
- A verified employer can fetch the photo of any visible worker if they know the worker id; ids are only exposed through search and invitations.

## 11. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Removing a photo manually (moderation, Supabase Studio)

```sql
-- find it
select user_id, avatar_path from public.worker_profiles where avatar_path is not null;
-- clear it (then delete the file in Storage, bucket avatars, folder <user id>)
update public.worker_profiles set avatar_path = null where user_id = '<worker id>';
```
