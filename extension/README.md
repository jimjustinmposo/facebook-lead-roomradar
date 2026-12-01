# RoomRadar Group Scanner

## Version 1.0.6 — Send reviewed reply

Send on request details opens that original Facebook post, fills the exact reviewed draft, and clicks Post comment once. Confirmed comments mark the lead Contacted and close the details. Login checks, disabled comments, failed submissions, and uncertain outcomes leave the status unchanged. Pending and confirmed deliveries are recorded to prevent double submission; uncertain outcomes require checking Facebook. Scanning itself never posts comments. Permissions are unchanged. Reload the updated unpacked extension and refresh RoomRadar.


## Version 1.0.5 — comment icon workflow

Search → match lead criteria → require the post comment control → click it → capture the opened post address → save. Posts without a visible enabled comment control, or without a recovered original-post address, are skipped. No comments are typed or submitted. Existing leads can use Repair post link. Update the unpacked extension to 1.0.5, reload it, and refresh RoomRadar.


## Version 1.0.4 — search timestamp recovery

Recognizes timestamps such as “a day ago”, “yesterday”, and full calendar dates. Supports search cards without message/profile attributes and captures full-page post navigation. Resolves links before scrolling results away. Existing leads offer **Repair post link**, which can replace an incorrect saved URL while preserving notes and archive state. Update the unpacked extension to 1.0.4, reload it on the browser Extensions page, and refresh RoomRadar.


## Version 1.0.3 — original-post links

Matching results with temporary search links are opened through their timestamps in the scanner-owned tab to recover a direct Facebook post URL. The scanner returns to search afterward. **Find original post** in RoomRadar can repair an older lead by searching for its saved text. If a post is deleted, inaccessible, or no longer loads, recovery reports that it could not find a link; it does not invent one. Recovered links update existing leads without changing archive state or notes.

Archive and restore are available in RoomRadar itself. Archived leads are excluded from the active inbox and New list, and remain in the Archived tab. Later scans do not restore them automatically.

This release also fixes forwarding of the requested scanner task from the app to the extension. Replace the extension files, reload it, and refresh RoomRadar. Permissions are unchanged.

## Version 1.0.2 — Facebook post search

**Scan posts** now goes directly to Facebook's `/search/posts/` page with the saved description keywords. “Match all” combines the words into one query; “Match any” searches each comma-separated term. With no description keywords it searches for room, partition, and bedspace requests. Loaded results are checked against the saved posting-age and price range before being sent to RoomRadar. Duplicate results are skipped. Search results can include posts outside your joined groups; they do not add those groups to your saved memberships.

**Scan joined groups** still collects your membership list as a separate operation. Update the unpacked extension files and reload the extension, then refresh RoomRadar. No new browser permissions are requested.

Facebook ranks and limits search results. A completed scan means the selected scroll depth and queries were checked, not every possible Facebook result. Missing dates or prices follow the saved include-unknown setting. Search links are kept when an original post link is not available. Review results before contacting anyone.

## Version 1.0.1

Fixes joined-group discovery when the membership-page heading or layout changes. The app now syncs every discovered group even when it has no leads, supports a group-list-only refresh, restores completed scan results after reopening, and checks the installed extension version. To update an unpacked installation, replace the files in the folder you originally loaded, click Reload for RoomRadar Group Scanner on your browser's Extensions page, then refresh RoomRadar.

Use RoomRadar in the same browser profile where this extension and your Facebook login are present. Chrome and Brave have separate app storage.

Load this unpacked Manifest V3 extension in Chrome, Edge, or Brave. The ChatGPT in-app browser cannot load it.

1. Open the browser's Extensions page (`chrome://extensions`, `edge://extensions`, or `brave://extensions`).
2. Enable Developer mode, choose **Load unpacked**, and select this directory containing `manifest.json`.
3. Sign into Facebook in the same browser. Use Facebook's English interface for this version.
4. Open https://roomradar-rental-leads.iridescentanchor5.chatgpt.site and refresh.
5. Click **Scan joined groups**, choose depth, and click **Start scanning joined groups**.

Keep the scanner tab open until it reports completion. You can stop a scan from RoomRadar or the scanner tab. A scanner-owned Facebook tab visits groups in sequence; other tabs are not changed. No comments, messages, or reactions are submitted.

## Scope and limitations

This is a local DOM reader, not an official Facebook API integration. It discovers group links from Facebook's joined-groups list and compares the count when available. It visits all discovered groups, but reads only the posts Facebook loads during the selected number of scroll passes. It does not read the entire group history or guarantee all posts in a date range. Ranking, layouts, network delays, collapsed descriptions, and language affect coverage. The app reports incomplete discovery and unreadable groups.

The request classifier uses English and a few Tagalog phrases; it can miss requests or include false positives. Budget and location fields are keyword suggestions. Posted dates are left unknown when a reliable machine-readable timestamp is absent; collection dates are never substituted. Check original requests before responding. Saved criteria filter the app's inbox after import; missing dates and budgets follow the criteria's include-unknown setting.

The extension is restricted to Facebook and the exact RoomRadar origin. It does not request cookie, password, history, or all-sites permissions. No external collection server is used; scan state is in extension local storage, and imported leads use RoomRadar's browser local storage. Do not use a shared browser profile for private group information. Results remain local until you export or copy them.

The extension has not been submitted to a browser store. Installation and live end-to-end scanning must be verified in your browser after loading it. Facebook changes may require reader updates. Use only where your access and the group's/platform's rules permit.
