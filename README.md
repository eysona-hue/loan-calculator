# Check My Payments v28.1.1

## Search and navigation

Use a branch from the latest production commit for each release. Build from source and commit the generated dist alongside the source. Confirm the preview and test both languages before merging to main. The calculator directory groups all 21 routes by topic. Keep each route in exactly one directory group, and give each educational guide a direct link to a calculator. Run the SEO and navigation browser suites when editing metadata, titles or links.

## Interactive landing pages

The shared renderer in `landing.js` supplies bilingual defaults for eight tools. The federal student calculator keeps its own model and now exports a monthly CSV. Vehicle price excludes financed sales tax and one-time fees. Use dollar amounts from a quote. Trade equity equals allowance less payoff. Interest comparisons hold the principal and rate fixed and omit optional monthly expenses and extra principal.

Run `npm test` and rebuild with `npm run build`. Start the preview with `npm start`. In a Playwright environment run the browser, mobile, insights, reports, landing and seo scripts in `tests/` with Node. Set `CHROME_PATH` to a Chromium executable when needed. Rebuild before committing so the checked-in static pages match the source.

## Bilingual SEO release

Run `npm run build` before serving. The root HTML is a template. Deploy the repository with the existing Vercel build and API, using clean URLs and the generated `dist` directory. Opening the template as a file bypasses routing and the build. Use `npm start` for local verification.

The catalogue comes from `publicPaths()`. Add both translations, a directory link and coverage in tests for any future page. English uses the original paths. Spanish uses `/es` and `/es/...`. Rebuild the source sitemap after changing the inventory. Run `node tests/seo.cjs` with Playwright in the test environment in addition to the calculator suites. The local server simulates the unavailable source status API. Confirm Vercel routing, production response headers and live monitor integration on a deployment.


The public site is [www.checkmypayments.com](https://www.checkmypayments.com/).

## Mobile calculator

v27.0 uses a four-field editor, optional expense and affordability groups, in-memory mode drafts, a mobile payment breakdown and explicit required and planned payments. Extra payments, income and other debt start at zero. The tests retain the v26 estimates with explicit additional payments. The comparison form uses years, including fractional years for auto loans.

v27.1 adds the offers table, swap and comparison printing, expandable annual summaries, guided student estimates and editable affordability scenarios.

v27.2 adds a dark or light palette, native link sharing with copy fallback, and one-page, detailed and complete reports. The detailed option includes assumptions and charts. Choose full for the monthly schedule. Browser print settings affect pagination. The monthly CSV retains the established data columns for compatibility. Financial values, income, email and query strings must stay out of analytics event payloads. PDF requests measure the print action, not whether a visitor saved the file.

Run the site locally and use tests/browser.cjs, tests/mobile.cjs, tests/insights.cjs and tests/reports.cjs with Playwright and CHROME_PATH in the test environment. Test keyboard and touch interaction on physical devices when available.

## Previous release changes

1. Home and car prices keep the down payment when edited. A cash purchase drops extra principal. Missing income has no rating. Identical offers tie. Shared links restore the selected view and both offers in Compare. Visitors can inspect the shared fields. New links exclude income and other debt. Existing links may already be stored in logs or messages.
2. A daily source check compares nine federal pages and feeds with a reviewed baseline. The student page reports an unconfirmed, successful, overdue or review status. Only the check date and success indicator are public.
3. The federal estimator uses the first disbursement period and loan type, shows fees and net proceeds separately, and models fixed terms and prepayment. It also offers a limited initial Repayment Assistance Plan (RAP) estimate. The rates file is the only source of preset values.

## How to preview a version

1. Sign in to [GitHub](https://github.com/eysona-hue/loan-calculator) and [Vercel](https://vercel.com/dashboard). Open the existing Vercel project for the www domain. Check that its connected repository is `eysona-hue/loan-calculator`, production branch is `main`, and the root folder is the repository root. Note the current Production deployment and commit for rollback. Do not create a new project or change DNS.
2. Check the latest commit on GitHub. If `main` has changed since `b8ae56f`, compare the changes before replacing any files. Save a backup with **Code → Download ZIP**.
3. In the branch menu, start from `main`, type `seo-v27-2-1`, and create that branch. Verify the branch label at the top before uploading. Anyone can see a branch on a public repository. Keep passwords, tokens and customer details out of it.
4. Extract the release ZIP on your computer. Open the extracted folder. In GitHub choose **Add file → Upload files**. Drag the contents, including the folders, into the upload area. The first level should show `package.json`, `app.js`, `api/`, `scripts/`, `tests/` and `vercel.json`. Do not upload the ZIP, a wrapper folder or the separate offline HTML demo.
5. Choose **Commit changes** on `seo-v27-2-1`. Use a message such as “Preview v28.0.0 calculator and student loan updates”. A commit saves a version. When the Vercel Git integration is enabled, that branch gets its own Preview link. Open **Vercel → Deployments** and check the branch, commit and Preview label. Verify access protection before sharing a preview link.
6. Test the preview below. Run node scripts/verify-sources.js locally before merging and check the automated workflow on main after publication. The offline file and the local static server intentionally show no confirmed live check.

## What to test before launch

- With the default examples, type 500000 into Home Price. Confirm $90,000 down and $3,499 required and $3,699 planned after entering $200 extra. Switch to Car and type 42000. Confirm $5,000 down and $966 required and $1,016 planned after entering $50 extra.
- Clear income. The affordability score disappears. Copy A to B and check four ties. Change B to 5.55%, preview the shared fields, copy the link and open in another tab. It should reopen Compare and exclude income and other debt. Reset and refresh.
- Use $30,000 as a hypothetical 2026–27 undergraduate amount with no other Direct Loans. Confirm the annual limit warning. At 6.52% it should estimate $261.66 per month over 15 years. Confirm that Parent PLUS hides RAP. Choose a manual period and confirm the calculator asks for a rate and fee.
- Check English and Spanish, mobile and desktop, paper or PDF preview and CSV. Confirm the links, /robots.txt, /sitemap.xml, /student-loan-calculator and www canonical tags. Google Analytics G-R3GM5FZB6T loads only on production hostnames. Verify real traffic and URL privacy after publishing. Search Console and ad settings were left alone.

## Daily verification

The [federal source check](https://github.com/eysona-hue/loan-calculator/actions/workflows/federal-sources.yml) runs after pushes to main or phase-four, by manual dispatch, and on a daily schedule requested for 12:23 UTC. Start times can vary. No check edits rates or formulas.

- **Info** covers an older item leaving a rolling feed or a recognized training recording announcement. Reordering alone is ignored. No failure email is requested for these events.
- **Review** flags potentially relevant new or edited proposals, announcements or notices. Read the title, link, action and document ID in the run summary. A proposed bill alone does not establish an effective rule.
- **Critical** covers matching public laws or final rules, differences in monitored rate, fee or repayment pages, expired presets and incomplete verification. A failure can reflect a layout change or an outage. Transient downloads get up to three attempts. Check dates, exceptions and borrowers affected before making a financial change.

Review and critical states fail the workflow so GitHub can notify subscribers. The generic email subject is controlled by GitHub. The summary compares current entries to the last reviewed inventory, not to yesterday. Full-page sources record an address and fingerprints. The feeds cover a rolling selection of titles and available details, not every provision of every law.

For an outstanding review, follow the report link and compare the relevant official texts. Check both effective and disbursement dates. Update and test calculator logic separately if necessary. To acknowledge a completed review, update only reviewed entries in scripts/reviewed-sources.json, using inspect(source, body) for document inventories and hashes. Keep the revision in sync with studentLoanSourceMonitor.json. Set reviewedThroughRun to the last fully reviewed workflow run ID only after resolving all open alerts. Test with npm test and node scripts/verify-sources.js. Use a new workflow run rather than rerunning an older job to preserve history.

The scheduled check carries unresolved source IDs in GitHub annotations. It checks up to 30 recent runs and reports an incomplete check when earlier state cannot be established. A successful retrieval can clear a temporary outage. Local verification checks the reviewed snapshot without GitHub history. The public endpoint returns only a time, success flag and optional severity. The bilingual calculator flags stale results after 48 hours. Its manual rate review date remains separate.

The GitHub schedule needs no extra services. The optional private webhook implementation in api/loan-check.js is dormant by default. If switching to it, configure CRON_SECRET, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN and LOAN_ALERT_WEBHOOK in Vercel before enabling a production cron for that endpoint. Never commit secrets. A separate storage baseline requires its own initial review.

## Publish or restore a version

1. Once the preview and monitoring setup are approved, choose **Compare & pull request** on GitHub. Verify base `main` and compare `seo-v27-2-1`. Review the files, create the pull request, then merge only when ready to publish. With the normal Vercel integration, that merge starts a production deployment. Check that the deployment is Ready and www shows v28.0.0. Repeat the smoke tests and confirm monitoring. No domain transfer or Google re-registration is needed.
2. Record the working commit and optionally tag it `v28.0.0`. For the next small correction, create another branch from current `main`, such as `next-release`. Update `APP_VERSION` in `app.js`, the package and lock file versions and release notes. Rebuild `dist` from source before committing. A version label alone does not deploy anything.
3. If the release fails, use **Instant Rollback** on the previous good production deployment in Vercel. Confirm www and verify the schedule. Revert or fix the change in GitHub too. After a rollback, Vercel pauses automatic domain assignment. Restore it by promoting the corrected deployment once tested.

[GitHub uploads](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) · [Vercel Git integration](https://vercel.com/docs/git/vercel-for-github) · [Scheduled checks](https://vercel.com/docs/cron-jobs/manage-cron-jobs) · [Rollback](https://vercel.com/docs/instant-rollback)

## Engineering and scope

Use Node.js 24. Run `npm ci`, `npm test`, `npm run build` and `npm start`. Open [the local preview](http://127.0.0.1:4173). `npm run monitor` performs a one-time public source check without sending notifications, reading storage or updating a baseline. For the optional browser suite, install Playwright and Chromium in a separate test environment and run `node tests/browser.cjs` with the static server running. Set `NODE_PATH` for an external Playwright installation and `CHROME_PATH` if using a separate Chromium binary.

The fixed-payment model estimates one Direct Loan with a single disbursement, equal monthly periods and a user-selected assumption for capitalization. Other Direct principal affects term selection only. Confirm exact day counts, allocations, eligibility, exceptions, fees on split disbursements and repayment terms with the servicer. The RAP example is an initial monthly amount for a single filer with eligible debt. It excludes joint allocation, future income changes, forgiveness and subsidy histories. It does not determine eligibility or enforce every borrowing limit.

The source URLs are in `studentLoanRates.json` and `studentLoanSourceMonitor.json`. See the [final rule](https://www.govinfo.gov/content/pkg/FR-2026-05-01/html/2026-08556.htm) and [Federal Student Aid](https://studentaid.gov/articles/repayment-calculator/).

