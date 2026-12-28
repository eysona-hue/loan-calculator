# Check My Payments v26.0.0

Release candidate prepared December 28, 2026. Built from [v25.12 on main](https://github.com/eysona-hue/loan-calculator/commit/2de47bc3492cb99d926b4b63fe91c8d41ed4842d). The public site is [www.checkmypayments.com](https://www.checkmypayments.com/).

## Release changes

1. Home and car prices keep the down payment when edited. A cash purchase drops extra principal. Missing income has no rating. Identical offers tie. Shared links restore the selected view and both offers in Compare. Visitors can inspect the shared fields. New links exclude income and other debt. Existing links may already be stored in logs or messages.
2. A daily source check compares nine federal pages and feeds with a saved baseline. The student page reports an unconfirmed, successful, overdue or review status. Only the check date and success indicator are public.
3. The federal estimator uses the first disbursement period and loan type, shows fees and net proceeds separately, and models fixed terms and prepayment. It also offers a limited initial Repayment Assistance Plan (RAP) estimate. The rates file is the only source of preset values.

## How to preview a version

1. Sign in to [GitHub](https://github.com/eysona-hue/loan-calculator) and [Vercel](https://vercel.com/dashboard). Open the existing Vercel project for the www domain. Check that its connected repository is `eysona-hue/loan-calculator`, production branch is `main`, and the root folder is the repository root. Note the current Production deployment and commit for rollback. Do not create a new project or change DNS.
2. Check the latest commit on GitHub. If `main` has changed since `2de47bc`, compare the changes before replacing any files. Save a backup with **Code → Download ZIP**.
3. In the branch menu, start from `main`, type `preview-v26`, and create that branch. Verify the branch label at the top before uploading. Anyone can see a branch on a public repository. Keep passwords, tokens and customer details out of it.
4. Extract the release ZIP on your computer. Open the extracted folder. In GitHub choose **Add file → Upload files**. Drag the contents, including the folders, into the upload area. The first level should show `package.json`, `app.js`, `api/`, `scripts/`, `tests/` and `vercel.json`. Do not upload the ZIP, a wrapper folder or the separate offline HTML demo.
5. Choose **Commit changes** on `preview-v26`. Use a message such as “Preview v26.0.0 calculator and student loan updates”. A commit saves a version. When the Vercel Git integration is enabled, that branch gets its own Preview link. Open **Vercel → Deployments** and check the branch, commit and Preview label. Verify access protection before sharing a preview link.
6. Test the preview below. Vercel schedules run in production. Use a separate test database and a test notification destination for manual end-to-end testing. The offline file and the local static server intentionally show no confirmed live check.

## What to test before launch

- With the default examples, type 500000 into Home Price. Confirm $90,000 down and $3,699 a month including the sample extra payment. Switch to Car and type 42000. Confirm $5,000 down and $1,016 a month.
- Clear income. The affordability score disappears. Copy A to B and check four ties. Change B to 5.55%, preview the shared fields, copy the link and open in another tab. It should reopen Compare and exclude income and other debt. Reset and refresh.
- Use $30,000 as a hypothetical 2026–27 undergraduate amount with no other Direct Loans. Confirm the annual limit warning. At 6.52% it should estimate $261.66 per month over 15 years. Confirm that Parent PLUS hides RAP. Choose a manual period and confirm the calculator asks for a rate and fee.
- Check English and Spanish, mobile and desktop, paper or PDF preview and CSV. Confirm the links, /robots.txt, /sitemap.xml, /student-loan-calculator and www canonical tags. Google Analytics G-R3GM5FZB6T loads only on production hostnames. Verify real traffic and URL privacy after publishing. Search Console and ad settings were left alone.

## Turn on the daily check

In the existing Vercel project's **Settings → Environment Variables**, set four Production values before deployment. Keep secrets in Vercel. Do not put them in GitHub, chat or a browser URL.

| Name | Where the value comes from |
| --- | --- |
| `CRON_SECRET` | A randomly generated secret, for example 32 random bytes. Vercel uses this for the scheduled request. |
| `UPSTASH_REDIS_REST_URL` | HTTPS REST endpoint from the selected Upstash Redis database. |
| `UPSTASH_REDIS_REST_TOKEN` | Corresponding read and write REST token. |
| `LOAN_ALERT_WEBHOOK` | Private HTTPS endpoint that accepts JSON with a text field, such as an incoming Slack webhook for the site owner. |

If values are added later, redeploy so they take effect. Check service limits and pricing before provisioning. No borrower data is needed by these services. Choose a destination you control. The first successful scheduled run sends a confirmation. Review the government pages before accepting the first baseline. No secret or webhook is included here.

- `vercel.json` requests one production run per day at 12:23 UTC, around 8:23 a.m. in Santo Domingo. Actual timing depends on plan. In Vercel, inspect Cron Jobs and function logs. After release, run the job once from the dashboard and check the notification, the date on the student page and the public `/api/loan-status` response. Allow two minutes for caching. A missing result or more than 48 hours without a check needs investigation. A stopped scheduler cannot notify you about its own outage. An independent uptime check is advisable.
- The job checks content markers, published percentages, relevant headlines and page fingerprints. It stores government source metadata and alert state. A changed source stays flagged pending review. A failed retrieval is retried at the next check. A change in alert state, recovery, and weekly reminders for unresolved issues trigger notifications. A 503 can mean a failed check or an outstanding review. Check logs and the stored report.
- A green check means that the monitored content passed its checks. A feed can omit an item, a law can change without a matching headline, and a routine wording change can trigger a review. A check is not legal verification. A second reviewer should confirm eligibility and repayment assumptions against official sources before launch.
- When notified, review the actual agency notice, covered loan types and effective dates. Change `studentLoanRates.json` for rate or fee windows, `federal.js` for formulas, and both languages in `app.js` for explanations. Add tests for boundary dates and amounts. Change `lastChecked` only after verification. Increment `revision` in `studentLoanSourceMonitor.json` only after resolving every outstanding source change. The next check establishes a fresh baseline. Test in a branch and repeat the release workflow.
- Reviewed annual presets activate by date. Unrecognized periods require manual input. The monitor never rewrites rates or law automatically.

## Publish or restore a version

1. Once the preview and monitoring setup are approved, choose **Compare & pull request** on GitHub. Verify base `main` and compare `preview-v26`. Review the files, create the pull request, then merge only when ready to publish. With the normal Vercel integration, that merge starts a production deployment. Check that the deployment is Ready and www shows v26.0.0. Repeat the smoke tests and confirm monitoring. No domain transfer or Google re-registration is needed.
2. Record the working commit and optionally tag it `v26.0.0`. For the next small correction, create another branch from current `main`, such as `preview-v26-0-1`. Update `APP_VERSION` in `app.js`, the package and lock file versions and release notes. Rebuild `dist` from source before committing. A version label alone does not deploy anything.
3. If the release fails, use **Instant Rollback** on the previous good production deployment in Vercel. Confirm www and verify the schedule. Revert or fix the change in GitHub too. After a rollback, Vercel pauses automatic domain assignment. Restore it by promoting the corrected deployment once tested.

[GitHub uploads](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) · [Vercel Git integration](https://vercel.com/docs/git/vercel-for-github) · [Scheduled checks](https://vercel.com/docs/cron-jobs/manage-cron-jobs) · [Rollback](https://vercel.com/docs/instant-rollback)

## Engineering and scope

Use Node.js 24. Run `npm ci`, `npm test`, `npm run build` and `npm start`. Open [the local preview](http://127.0.0.1:4173). `npm run monitor` performs a one-time public source check without sending notifications, reading storage or updating a baseline. For the optional browser suite, install Playwright and Chromium in a separate test environment and run `node tests/browser.cjs` with the static server running. Set `NODE_PATH` for an external Playwright installation and `CHROME_PATH` if using a separate Chromium binary.

The fixed-payment model estimates one Direct Loan with a single disbursement, equal monthly periods and a user-selected assumption for capitalization. Other Direct principal affects term selection only. Confirm exact day counts, allocations, eligibility, exceptions, fees on split disbursements and repayment terms with the servicer. The RAP example is an initial monthly amount for a single filer with eligible debt. It excludes joint allocation, future income changes, forgiveness and subsidy histories. It does not determine eligibility or enforce every borrowing limit.

The source URLs are in `studentLoanRates.json` and `studentLoanSourceMonitor.json`. See the [final rule](https://www.govinfo.gov/content/pkg/FR-2026-05-01/html/2026-08556.htm) and [Federal Student Aid](https://studentaid.gov/articles/repayment-calculator/).

