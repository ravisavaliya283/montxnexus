# MontX Nexus 1.0.0 · Review build

The dashboard, field forms and Google adapter use the same business rules. See [release checks](RELEASE.md) for coverage and remaining live checks.

Construction workspace for site teams, contractors and owners. The responsive React and TypeScript frontend builds to static files. Google Sheets stores company records. Google Drive holds JSON backups created by the admin. The company’s bound Apps Script connects the two to the browser.

## Try the workspace

Choose **Aarav Projects → Admin → Continue (arrow) → Sign in** for the sample dashboard. The sample account is filled automatically. Select the company name to switch samples or remember the selected company on this browser. Sample records live in memory and reset on reload. Saffron Infra is a separate sample company. A new Google installation starts empty.

1. Use **Quick add → Add site** to create a site. Select it on the dashboard to filter the registers.
2. Choose **Add vendor → Labour**. Enable Karigar, Majur or both, enter the daily rates and assign the sites where this contractor works.
3. Open **Mark attendance**. Choose date, site and vendor. Use the Karigar and Majur tabs to fill shifts, optionally switch on hourly work and review the combined payout. Tap + or − for a whole worker, hold to repeat or type a half count such as 1.5. You can copy the last crew or edit a saved shift. Each site, vendor and date has one attendance record.
4. Open **Attendance → Salary** or **Accounts → Salary** as Admin. Choose the month, vendor and site. Use **Withdrawal / payment** to record an advance or salary payment and review the closing balance. For an advance unrelated to a site choose **Not site-specific**.
5. Choose **Quick request**. Select the site, date and one of nine categories. Pick an item or **Custom item**, enter the quantity, check the unit and optionally choose or type a variant. Review before creating the request. Each category includes up to three recent additional items from this site. Sand, grit, kapachi, metal, rubble and bricks use whole loads. Cement uses bags. Admins open **Materials → Requests**, acknowledge, select an eligible supplier and expected date, confirm, dispatch and receive. Create a supplier in place if none matches. The saved supplier is selected automatically. Each receipt covers one load or part of the requested quantity. A matching unlinked receipt can be linked without duplicating stock or billing. Vehicle numbers are optional at dispatch. Record a challan, vehicle and actual quantity when receiving each delivery. Add steel by size or calculate net weight for a weighed load. If the purchase rate is unknown, leave it blank and complete it in the delivery register later. Use **Stock** to record consumption or wastage.
6. In **JCB & Tractor**, select a vendor with the appropriate rate and enter the working sessions or tractor count. Use **Accounts** to enter site or office income and expenses and settle vendor balances.
7. Use **Activity** to search records and check site edit history. Download filtered CSV files or use the print action to save a register as a PDF. Search sites, vendors and actions with Ctrl+K or Cmd+K.

Changing the site keeps the selected attendance day, Materials tab and Salary month. The contractor or supplier filter clears if the vendor has no assignment or records at the new site. From **Attendance**, **Salary** opens with the selected contractor and month.

Tap anywhere on an Attendance row to open the full record directly. **Details** shows the paid days contributed by each shift and any notes. Hourly work contributes one paid day per nine hours. Admins can review the recorded rates and wages. Supervisors and admins can edit attendance on active sites. Saving a correction returns you to the same filtered list.

The four dashboard cards follow the site filter. Admins see labour cost, recorded material cost, paid days and machine hours. Supervisors and viewers see shift entries, deliveries, paid days and requests. Each link opens the matching register for the current month. The percentage compares the month to date with the previous calendar month. A missing baseline or missing purchase rates suppress the percentage. The paid-days ring uses the highest monthly total in the last twelve months. Daily tractor entries do not contribute to machine hours.

On the dashboard, use the month arrows below the site and project cards to review another month. This changes the calendar, recorded cost breakdown and CSV export. The four cards at the top still show the current month. Calendar shades compare paid days among recorded dates in the selected month. Select a date to open its attendance or choose **View month**. On the Attendance page, switch between **Day**, **Month** and **All dates**. You can move between months while keeping the contractor filter.

Admins can choose a cost category to see its share of recorded spending. Receipts awaiting rates leave the total incomplete. **Export CSV** downloads the selected site's monthly summary and daily attendance. Financial totals and machine hours are available only to admins.

Materials, Accounts and Activity have a single row of section tabs beside the title on wide screens. On phones, swipe the row below the site controls to see more sections. Selecting a section brings it into view. With a section tab focused, use the left and right arrow keys to switch sections, Home for the first or End for the last.

The Requests badge counts open orders. Outstanding counts site and vendor balances with an amount due. The badges follow the selected site and search. Attendance periods, vendor types and the All and Unread notification views use compact filters.

Desktop forms use widths of 480, 540 or 600 pixels. Required site fields default to the selected site or the only eligible site. Attendance selects a sole active labour vendor and displays paid days for each trade. Open **Add notes** for optional text. Expense and income suggestions come from the same site, entry type and category. Check the remaining vendor balance or available stock before saving. Backdated usage reserves stock needed by later entries.

Choose **Share location** under **Site locations** on the dashboard or on a card in **Sites**. You can also open **Share location** while dispatching an order or awaiting delivery. **Open in Google Maps** lets you check the saved map link. If there is no link, Maps searches for the address, which can be approximate. Use **Copy link** for the URL alone. WhatsApp and the device share menu (where available) include the site name, address and map link. Choose the recipient and confirm in your messaging app.

The welcome heading opens the company menu. Search, Quick add, the notifications bell and profile sit together in the header. The bell opens **Notifications** without changing pages. It counts unread items for the selected sites and company-wide device approvals for admins. Open an item or use **Mark all as read** to clear its unread indicator in this tab. Read items remain in **All** until resolved. Changes such as a partial delivery or a newly overdue order bring back the unread indicator. On narrower screens, **More** in the dashboard shortcut row lists every permitted entry action.

On phones, **Add** opens the entry menu. **More** opens the full navigation. Open **Notifications** for missing attendance, orders, late deliveries, missing prices, depleted stock, balances and device approvals. Select the save indicator beside the site filter to see the last update in IST, inspect pending entries, or choose **Update now**. Sample mode uses temporary records only. No daily progress report is required.

## Set up one company in its own Google account

Use a new, private Sheet for each company. Never share the raw Sheet, script editor or backup folder with field staff. Editors can read and change the underlying data and account settings. The company owner should control all three. This review build is for synthetic data.

1. Open [a blank Sheet](https://sheets.new) as the company owner. Select **Extensions → Apps Script**. Replace the starter code in Code.gs with the entire [Google installer](google/Code.gs) and save. The sign-in screen also offers **Connect company → Copy script**.
2. Reload the Sheet. Select **MontX Nexus → Setup and site access** and approve the permissions. Enter the company name and select **Create company and Drive folder**. Save the three single-use keys privately. The installer refuses nonempty workbooks. If the menu does not appear, run `setupMontX` once from the Apps Script editor and return to the Sheet.
3. Open Apps Script from the setup panel. The Google account owner must select **Deploy → New deployment → Web app** and grant access. For an isolated test, choose **Execute as yourself** and **Anyone**. This makes the endpoint publicly reachable under the owner’s permissions. Keep the workbook and folder private. If your organisation blocks this setting, use the sample workspace until the deployment model is reviewed.
4. Return to the panel. Select **Check deployment** and copy the web app URL ending in `/exec`. Use **Connect company → Test and connect** on the MontX sign-in page. Use only a deployment you own or trust. The browser remembers one installation at a time. Sign out and select **Change company** to switch companies.
5. Choose **Set or reset password**, enter `admin`, the matching activation key and a new test password. Repeat for the other accounts as needed. To replace a lost key, use **MontX Nexus → Reset an account** in the owner’s Sheet.
6. After the admin has created sites, refresh the setup panel. By default both field roles have access to all sites. Choose **Supervisor** or **Viewer**, clear **All current and future sites**, select the permitted sites and save. Check the selection before providing a field user with a key. The first browser for each account enrols automatically. Admin approval for later browsers is under **Devices**.
7. In **My account**, the admin can save a company snapshot to the owner’s Drive folder. The snapshot contains operational data and site history. It omits account credentials and sessions. There is no automatic restore or migration from earlier MontX workbooks.

The setup panel runs inside the company Sheet. The optional master Sheet below keeps a separate list for release management. Each company retains its records. A second company follows the same process from a separate blank Sheet in its own Google account.

| Role | Access |
| --- | --- |
| Admin | Sites, vendors, rates, field entries, machinery, accounts, browser approvals and Drive backup |
| Supervisor | Assigned site edits, attendance, material requests, consumption and waste. Rates and financial entries are hidden. |
| Viewer | Read-only operational views for assigned sites. Rates and financial entries are hidden. |

## Calculation rules

- Dates use Indian Standard Time. Currency is INR.
- A Full Day (9 hours) pays 1 daily rate. Half Day (4.5 hours), Full & Half (12 hours) and Double (15 hours) pay 0.5, 1.5 and 2 daily rates respectively. Hourly pay equals workers × hours each × daily rate ÷ 9. Each saved entry retains its original rates when corrected.
- Worker entries count shift and hourly workers. Attendance days include weighted shifts and hours ÷ 9. The salary statement lists shift days and worker-hours separately.
- Salary balance equals the opening balance plus attendance earnings less advances and payments. For example, 2 full Karigar and 1 half Karigar at ₹900 earn ₹2,250. With a ₹450 advance the closing balance is ₹1,800. That becomes the next month’s opening balance. Non-site transactions appear separately under General / Office.
- JCB charges use actual minutes in up to two sessions. The calculation excludes gaps and the part of each session that falls between 1 PM and 2 PM. A shift from 8 AM to 6 PM therefore bills 9 hours. Tractor charges equal count × daily rate.
- Net weight equals gross less empty vehicle weight. Steel totals add the rounded price of each size line. Completing a missing price updates the same delivery without adding stock twice.
- Attendance, deliveries, machinery and expenses contribute to costs. Ordinary vendor payments cannot exceed the outstanding amount at that site. Salary advances can carry forward as a credit. Recording payments does not transfer money.
- Stock equals receipts less consumption and wastage for each site, item, variant and unit. The script rejects a negative daily balance, duplicate supplier challans and receipts exceeding the requested amount.
- Site, vendor, attendance and salary transaction edits and delivery price updates append versions. Conflicting edits require a refresh. Other posted entries are append-only. Use test data during review.

## Updating the previous field preview

For vehicle-optional dispatch on an existing installation, back up the company script, replace its Code.gs with the current version and update the existing web app deployment. Keep the same company and URL. The website update alone cannot change a previously deployed Google script.

The frontend requires the included [Code.gs](google/Code.gs) and protocol `montx-sheets-field-v4`. For a field-v2 or field-v3 review company, finish outstanding saves, back up the Sheet and script, replace the bound script, then update the existing web app deployment to a new version. Keep the same installation and test the connection. The existing field-v3 password namespace is preserved. Matching field-v2 tables can gain trailing site map and vendor options columns. This upgrade does not import a V23 workbook.

- Edit legacy suppliers in **Vendors** before purchasing from them. Add each material, exact variant, delivery unit and effective date. A blank variant matches a plain item. Add a dated line to change the default price. The newest eligible line applies at entry time. Staff can leave a price unknown for later completion. Existing posted prices stay unchanged.
- Unfinished earlier requests enter the acknowledgement workflow. Previous receipts still reduce the remaining balance. Historical pooled stock stays pooled. New receipts and usage track variants. Before rolling back, stop writes, keep a copy of the updated workbook and reconcile any new records. Restore the matching frontend, script and pre-upgrade workbook together.

## Connection recovery

Only the static app shell is cached by the production service worker. Google requests bypass it. On reload, a snapshot less than five minutes old can open after a server check of the session, device, company, role, expiry and site membership. A fresh workspace is then requested. New sign-in and reopening company data require a connection. Automatic startup retries are bounded. The retry button remains available.

Connected workspaces check for updates once a minute while visible and idle, and when the tab becomes visible again. Background checks pause while a form or dialog is open or entries are waiting for an automatic retry. Submitted changes retry when the connection returns. Unsubmitted forms stay private to the current view.

Field writes keep an operation ID. If a save is interrupted, the same tab can retry it automatically or manually in **Save status**. A conflict needs review. Discarding the retry cannot reverse an already posted record. This review build uses per-tab session storage for snapshots and queued edits. Keep the tab open until confirmed, particularly before changing deployments. Closing the tab or clearing storage can lose pending changes. Credentials, login, backup and device actions are never queued. Use trusted browsers and synthetic data only.

## Optional master administration

1. In a separate, private Google Sheet controlled by the system owner, install [Master.gs](google/Master.gs) as the only bound script and reload. This script uses the **MontX releases** menu. Leave it undeployed. Keep the master Sheet, its editor and script properties private.
2. In a company Sheet, choose **MontX Nexus → Pair with master Sheet**. In the master menu choose **Pair company**. Enter the label, company web app URL and pairing key in the prompts. Use only trusted company deployments. The key is held in the master's script properties. The company keeps its digest. Choose **Revoke master access** in the company Sheet to stop access.
3. Enter a version such as `1.0.1` in column C and a mode in D. **Monitor** reads status and leaves current approval unchanged. **Auto** approves the target. **Hold** clears automatic reload approval. Run **Sync companies** or enable the optional hourly trigger. The last client column reports the last version seen on an authenticated workspace read.
4. The web host must already serve the new frontend at the same origin. An open connected tab checks the published version after startup and every ten minutes, and reloads only for the exact approved newer version with the same protocol. Open dialogs, pending edits, account forms, errors and offline state defer reload. A normal page refresh uses the currently hosted build regardless of the mode. The master has no record access or deployment privileges. The owner remains responsible for publishing builds and updating Apps Script for incompatible changes.

## Develop and deploy the frontend

Use Node.js 22.18 or later and npm. The project also includes VS Code tasks.

```sh
npm ci
npm test
npm run build
npm run dev
```

For Cloudflare Pages, set the project root to the repository root, build command to `npm run build` and output directory to `dist`. Use HTTPS or localhost. No Cloudflare database, Worker, storage binding or company credentials are needed in the frontend. The local preview command is `npm run preview` after building.

The Google source lives in [classic.js](google/classic.js), [operations.js](google/operations.js), [engine.js](google/engine.js), [bridge.js](google/bridge.js), [releases.js](google/releases.js) and [setup-panel.html](google/setup-panel.html). Run `npm run prepare:google` to regenerate Code.gs and the downloadable script. Commit Code.gs with its source.

## Verification and review limits

The automated tests execute the generated Apps Script with local substitutes for Sheets, Drive, locking and browser requests. They cover the installer, roles, sessions, site access, wage calculations, duplicate writes, stock, payments, backup and chart totals. A live Google deployment still needs an owner-run test of permissions, browser requests, activation and backup. Test the deployed frontend at phone and desktop widths before rollout.

This build has three starter accounts and loads the full permitted register. Before real payroll or financial use, review identity management, access to the public endpoint, retention, correction procedures, backup recovery and performance at company scale. It does not implement payroll disbursement, statutory tax invoices or migration from V23.

The supplied dashboard reference is retained at `/theme.html`. See [design credits](BASELINE.md).
