# RoomRadar

Step-by-step guide to using RoomRadar on another PC.

This source package contains **RoomRadar v1.0.9** and the **RoomRadar Group Scanner extension v1.0.6**.

## 1. What you need

- A desktop PC with an internet connection.
- Google Chrome, Microsoft Edge, or Brave.
- Your Facebook account, with access to the groups and posts you want to scan.
- The extracted RoomRadar source files or the scanner extension ZIP.

**Use RoomRadar, Facebook, and the extension in the same browser profile.** For example, if Facebook is signed in under your Chrome profile, install the extension and open RoomRadar under that same Chrome profile.

You do not need Python, Node.js, or a code editor to use the published app. The ChatGPT in-app browser cannot run the extension; use your desktop browser.

## 2. Copy the project to the other PC

### If you have the project ZIP

1. Copy `roomradar-source-v1.0.9.zip` to the other PC.
2. Right-click the ZIP and select **Extract All**.
3. Move the extracted `roomradar` folder to a permanent location, such as `C:\RoomRadar\roomradar`.
4. Open that folder. You should see `dist`, `extension`, `scripts`, `tests`, and this README.

### If you uploaded the project to GitHub

1. Open your GitHub repository on the other PC.
2. Click **Code → Download ZIP**.
3. Extract the downloaded ZIP.
4. Move the extracted project folder to a permanent location, such as `C:\RoomRadar`.
5. Locate its `extension` folder.

The GitHub download folder may have a name such as `roomradar-main`. The name does not matter; the extension folder must contain `manifest.json`.

**Keep the extracted extension folder in its permanent location.** The browser loads the extension from that folder; it does not install a separate copy of an unpacked extension.

## 3. Install the extension

1. Open the browser you will use for Facebook.
2. Open its Extensions page by typing the appropriate address in the address bar:

   | Browser | Extensions page |
   | --- | --- |
   | Chrome | `chrome://extensions/` |
   | Edge | `edge://extensions/` |
   | Brave | `brave://extensions/` |

3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the project's **`extension` folder**, for example `C:\RoomRadar\roomradar\extension`.
6. Check that **RoomRadar Group Scanner** appears, is enabled, and shows version **1.0.6**.

Select the folder containing `manifest.json`. Do not select the ZIP itself or the project folder above `extension`.

### Alternative: install from the scanner download

1. Download the scanner from:
   [RoomRadar scanner v1.0.6](https://roomradar-rental-leads.iridescentanchor5.chatgpt.site/roomradar-scanner.zip?v=1.0.6).
2. Extract the ZIP into a permanent folder.
3. Follow the same **Developer mode → Load unpacked** steps, selecting the extracted folder containing `manifest.json`.

You only need one installation of the extension in each browser profile.

## 4. Open Facebook and RoomRadar

1. In that same browser profile, open [Facebook](https://www.facebook.com/).
2. Sign in to your Facebook account.
3. Check that you can open the groups and posts you want to use.
4. Facebook's English interface works best with this version of the reader.
5. Open the published app:

   **[Open RoomRadar](https://roomradar-rental-leads.iridescentanchor5.chatgpt.site/)**

6. Refresh RoomRadar after installing or reloading the extension.
7. Open the Facebook scanner panel through **Scan posts** or **Progress and details**. Check that it reports **Scanner 1.0.6 connected**.

For normal use, open the published app above. Double-clicking `dist/index.html` is not the setup for Facebook scanning: the extension is configured for the published RoomRadar address.

## 5. Set your rental offer

1. Click **Your offer** in the sidebar.
2. Enter the area or neighbourhood.
3. Enter your monthly rent range, for example **1200** to **1500** AED.
4. Choose the accommodation type.
5. Enter availability and what is included.
6. Click **Save offer**.

RoomRadar uses these details when generating your reply draft.

## 6. Set your lead criteria

1. Return to **Lead inbox**.
2. Click **Lead criteria**.
3. Choose **Duration — posted within**, such as **Last 24 hours**. This means when the Facebook request was posted, not the person's rental duration.
4. Enter description words or phrases separated by commas, for example `looking for partition, Electra`.
5. Choose **Match all keywords** or **Match any keyword**.
6. Enter the person's monthly budget range, for example **1200** to **1500** AED.
7. Choose whether to include requests with an unknown posted date or price.
8. Click **Save criteria**.

**Match all** requires every entered term. **Match any** accepts a request matching at least one term. Unknown details can be included when that option is enabled, so check the original request before following up.

## 7. Scan groups and posts

### Save your joined groups

1. Click **Scan joined groups**.
2. Leave the scanner and its Facebook tab open while it collects the groups Facebook loads.
3. Open **Facebook groups** in RoomRadar to see the saved sources.

This action refreshes the group list. It is separate from scanning posts for leads.

### Find matching requests

1. Save your lead criteria first.
2. Click **Scan posts**.
3. Leave the scanner and its Facebook tab open until the scan finishes.
4. The scanner searches Facebook using the description criteria and checks the loaded requests against the saved criteria.
5. A matching request must have a visible, enabled **comment control**. The scanner opens it and captures the original post address.
6. Requests without a comment control or a recovered original-post address are skipped.
7. Return to RoomRadar and read the **Lead search results** report.

Scanning does not publish comments. Facebook search can return posts outside your joined groups, and only results loaded during the selected search depth are checked. Completion does not mean every possible Facebook post was searched.

## 8. Find the scan results in the inbox

1. Read the breakdown beneath **Lead search results**, such as **10 saved in inbox · 4 archived**.
2. Click **View saved scan leads** to show that scan's inbox records without other display filters hiding them.
3. Expand **Collected requests and save status** to see what happened to each match.
4. If results were collected but were not saved, click **Retry import**. This reads the extension's stored results without rescanning Facebook.

The scanner's **matches collected** count can include records already in your saved history. It is not always the number of newly added inbox records.

### Clear, Archive, and duplicate handling

- **Clear New list** hides active New leads without moving them to Archived. A later scan can bring cleared leads back to New, using their existing records.
- Polling the same scan does not immediately undo Clear New list.
- **Archive** moves a lead to Archived. Later scans do not return archived leads to New.
- **Restore** in Archived returns a lead to the inbox manually.
- Matching an existing record does not create another copy of that record.

## 9. Review a request and send a reply

1. Click **Review lead** on an inbox card.
2. Click **Open original post** and check that it is the correct request.
3. If the address is missing or incorrect, use **Find original post** or **Repair post link**.
4. Read and edit **Your reply draft**. New drafts begin with:

   > Kabayan nag hahanap po ba kayo ng partition?

5. Check the offer details and the exact text you want to post.
6. Click **Send** once.
7. Keep the sender and Facebook tabs open while RoomRadar attempts to post your draft as a comment on the original post.
8. After the comment is confirmed, RoomRadar marks the lead **Contacted** and closes the detail card.

If posting fails or cannot be confirmed, RoomRadar does not mark the lead Contacted. For an uncertain outcome, open the original Facebook post and check whether your comment appeared before attempting another comment. You can change the lead's Status manually after verifying it.

Live Facebook posting still needs verification in your browser. The automated checks use simulated Facebook pages; Facebook layout changes can require an extension update.

## 10. Understand what transfers to the other PC

The source ZIP and GitHub repository contain the app code. They do **not** contain your browser's saved leads, notes, settings, archive, cleared history, or comment-delivery history.

Each PC and browser profile has its own data. Signing in to the same Facebook account does not sync the RoomRadar inbox.

Before changing PCs:

1. Open RoomRadar on the old PC.
2. Click **Export CSV** to save a reference copy of the non-cleared leads, including archived records.
3. Keep the CSV somewhere you can access on the new PC.
4. Set up the offer and criteria again on the new PC, then scan there.

**There is currently no CSV import or full backup-restore feature.** The CSV is a reference file, not an automatic way to restore your workspace. Cleared records and extension delivery history are not included in that CSV.

Archived exclusions and sent-comment history also do not sync across PCs. On a new PC, check the original post before sending a reply so you do not repeat a comment sent from your old PC. Keep using the old PC if you need its complete existing workspace unchanged.

## 11. Update RoomRadar and the extension

The published website and the unpacked extension update separately.

1. Get the latest project or scanner ZIP.
2. Extract it and replace the files in the **same extension folder originally loaded** into your browser.
3. Open your browser's Extensions page.
4. Click **Reload** on **RoomRadar Group Scanner**.
5. Refresh RoomRadar and check the connected extension version.

Do not remove and reinstall the extension for a routine file update. Keep the same browser profile to retain its local data.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Scanner setup required / extension not connected | Open the published app in the browser profile containing the enabled extension. Reload the extension, then refresh RoomRadar. |
| Load unpacked cannot find the extension | Extract the ZIP first, then select the folder containing `manifest.json`. |
| Scanner version is too old | Replace the extension files in the loaded folder, click Reload, and refresh RoomRadar. |
| Facebook asks for login or verification | Complete that step yourself in Facebook, then start the scan again. |
| Matches collected but fewer inbox cards | Read the save-status breakdown. Check Archived and click View saved scan leads. |
| Results collected but not saved | Click Retry import. Read any storage or rejected-link message in the report. |
| Lead opens the wrong Facebook page | Use Repair post link, then check Open original post again. |
| Send is disabled | Check for an original post link, an archived lead, a pending delivery, a previously confirmed send, or an uncertain outcome. Read the message beside Send. |
| No readable results / no comment icon | Check that Facebook loaded the results and that comments are available. Try a broader query or a greater search depth. |
| Old leads are missing on the new PC | Workspaces do not sync between PCs or browser profiles. See section 10. |

## Optional: inspect or develop the project

```text
roomradar/
  README.md                 This guide
  dist/                     Website files and downloadable scanner ZIP
  extension/                Unpacked extension source; load this folder
  scripts/                  Version and extension-packaging helpers
  tests/                    Automated checks
  version.json              App version
  .openai/hosting.json       Existing Sites deployment configuration
```

For a local visual preview, install Python, open a terminal in the project root, and run:

```sh
python -m http.server 8766 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8766/`. This previews the website; the extension does not connect to localhost with its current configuration.

With Node.js installed, run the checks from the project root:

```sh
node --test tests/criteria.test.cjs tests/scanner.test.cjs tests/delivery.test.cjs
```

To rebuild the extension download with Python:

```sh
python scripts/package-scanner.py
```

Uploading the source to GitHub does not by itself publish the app at a new address. To use a different website address, update the permitted app origin in `extension/manifest.json`, `extension/background.js`, and `extension/bridge.js`, plus the app links in `extension/runner.html` and `extension/send.html`; rebuild and reload the extension. Continue using the published RoomRadar address for the setup described above.
"# facebook-lead-roomradar" 
