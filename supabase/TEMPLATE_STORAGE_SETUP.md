# Private template storage setup

This MIS release moves Word templates and the mail wording, signature HTML, and checklist workbook out of the shared case JSON. The app keeps them in a private Supabase Storage bucket under the signed-in user's ID. Case data and template files remain separate.

The app migrates existing template payloads the first time a user signs in after this release: it uploads a private generation, writes that generation's manifest, then removes the template payload from that user's `mis_state.data`. Backups still include templates. The app shows the serialized case payload size before and after migration.

## One-time Supabase setup

1. Open the MIS Supabase project and choose **Storage**.
2. Create a bucket named `mis-templates`. Leave **Public bucket** turned off.
3. Open **SQL Editor**, create a new query, paste the contents of [`mis-templates-storage.sql`](mis-templates-storage.sql), and run it. This only installs Storage access policies; it does not edit case rows.
4. Open the MIS and sign in. The first sign-in migrates that account's templates automatically. Keep the page open until the sync status says it is saved.
5. Repeat the first-sign-in step for each analyst who already has personal templates. Each account migrates only its own files.
6. To confirm access is private, inspect the bucket: object paths begin with a user UUID and each account only sees its own files while signed in.

If bucket policies are missing or the bucket is public, stop before signing in and correct the settings. The app does not apply SQL or change Supabase settings automatically.

## Backup and restore

Use **Backup & restore → Download backup (.json)** before maintenance. Restoring an older backup also restores its embedded template assets; the next sync migrates those assets back into private Storage. Keep a backup until the new release has completed its first sync.
