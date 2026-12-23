# MontX Nexus 1.0.0 · Implementation and verification

The latest field build is the baseline. This release follows the 16-item pending update queue from the feature inventory.

| Items | Change | Evidence |
| --- | --- | --- |
| 01 | Three-step Quick Request with review and load controls | Sample request on desktop and 390 px phone layout |
| 02–06 | KPI contrast, six-column Materials summary, date colours, nested borders and financial type | Dashboard and register inspection in light and dark themes |
| 07 | Shared native dialog for sign-in help, setup, workspace menus, details, forms and confirmations | Mobile bottom sheet and discard prompt retained the draft |
| 08–09 | Effective supplier catalogues, exact matching and inline creation | Ineligible suppliers excluded. New supplier preselected. A 12.5-tonne entry at ₹640 totalled ₹8,000. |
| 10–11 | Verified startup, save status, per-tab retries and manual conflict review | Mock Google tests include a lost response, busy lock and expired access |
| 12–13 | Optional private master Sheet and controlled frontend reload | Mocked pairing, monitoring, target approval, hold, revocation and version checks |
| 14 | Reviewed global, Corbel, field, classic and workflow styles | Scoped dialog rules, responsive grids, mobile controls, reduced motion and print exclusions |
| 15 | Authenticated sample browser checks | Desktop Admin and Supervisor, phone Admin and Viewer. Phone sizes are browser frames at 390 and 320 CSS pixels. |
| 16 | Full project and website-only ZIPs | Full source includes the Google scripts, tests and a prebuilt dist directory. The website archive opens at index.html when served from the web root. |

## Verification

Run `npm test` and `npm run build` with the Node version in README. Tests execute the generated company script and master script with Google service substitutes, the client transport and the service worker’s request filter. To repeat narrow-layout checks, run `npm run dev` and open `/tests/viewport.html` on the development server. Use the sample accounts. Check keyboard focus, close and retry behaviour, plus each role's permitted registers.

## Final interface checks

All 79 automated tests passed. In the sample workspace, switching sites kept the selected attendance date and Materials tab. Editing a record kept the review month and contractor. Opening Salary carried those selections forward. Switching to a site without that contractor cleared the filter.

A sample cement request reached Dispatch without a vehicle number. The Supervisor dashboard showed Mark attendance beside More at 320 CSS pixels. These browser checks used sample data.

## Design stages 10–13

- Stage 10 standardises section spacing, control sizing and typography. On the dashboard, More includes the remaining actions for your role.
- Stage 11 adds a monthly attendance calendar, an admin cost breakdown and a scoped CSV export. They use the existing register entries.
- Stage 12 adds Day, Month and All dates filters, compact form spacing and a reset action for empty attendance results.
- Stage 13 adds a moving selection indicator, register total transitions and a short popup exit. The interface respects reduced motion.

All 83 automated tests passed. Browser checks with sample data covered date and month navigation, a CSV download, selecting a cost category, the attendance popup, and the 320 CSS pixel layout.

## Stage 14

Restored Corbel glass submenus and compact filters. Long sections scroll horizontally on phones. Checked the desktop layout in both themes, month selection, site-specific counts, notifications and the 320 CSS pixel phone layout. All 87 automated tests passed, including new coverage for request and balance counts, restricted roles and the attendance period selection.

## Remaining rollout checks

- Use a disposable company Sheet to verify account activation, device access, CORS, Drive backups, pairing and scheduled updates in Google. Test the published version with a real offline interruption.
- Verify installation and layout on physical Android and iPhone devices, Firefox and WebKit. Browser viewport checks do not cover those environments.
- Run load tests on a representative company and review migration, rollback and access settings before using operational data. The earlier page tracker and pilot decision remain unchanged.
