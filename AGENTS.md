# RoomRadar project instructions

Read and follow `C:\Users\justin\.codex\RTK.md`.

## App version

The user requests a visible version beside RoomRadar, updated with every requested app edit. `version.json` is the app version source. For each user-requested change, run `rtk proxy node scripts/bump-version.mjs` once before packaging and publishing the finished change. It increments the patch version and updates the badge in `dist/index.html`. Do not bump again for retries or fixes within the same requested change. Keep the scanner extension version separate; update its manifest only when its code changes.

## Lead history

Clear New list marks only active New leads with clearedAt, hiding them from all lists, counts, filters, and exports. It must never move leads to Archived. Only manual Archive actions populate Archived. Preserve contacted/closed leads and existing archived records. Retain cleared history for deduplication. A later search scan may restore a cleared lead to New by updating the same record, preserving its ID and notes. Never restore archived leads automatically. Store clearedScanId when clearing so polling/replaying that same scan does not immediately undo Clear; a new scan ID makes the cleared lead eligible again. Legacy cleared leads without clearedScanId can return on the next import.

## Scanned post links

The user requires this workflow: search, match the saved lead criteria, require a visible enabled comment control, click it, capture the opened original post address, then save the lead. Skip results without a comment control or recovered direct post link. Never substitute a search URL or timestamp-only recovery. Keep the app import validation consistent with this rule. Rebuild the extension download using `rtk proxy python scripts/package-scanner.py` after extension edits.

## Reply comments

Default drafts start with `Kabayan nag hahanap po ba kayo ng partition?` and never include a recipient or group name. Send uses the exact edited draft and its original Facebook post. Only an explicit Send action can submit a comment; scanning must never send. Mark Contacted and close the details only on confirmed publication. Persist delivery IDs and submission state to prevent duplicate comments. Failed or uncertain outcomes must not mark Contacted or automatically retry submission.
