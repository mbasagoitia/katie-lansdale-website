# Expired content retention

News items, highlighted events, and custom Lions Gate Trio performances disappear from the public site at their chosen expiration. Events appear in the corresponding Studio page's Past events tab for reuse; manually archived events appear there as well after the page is published. Entries set to “Do not expire” are not selected for cleanup unless manually archived.

The cleanup script removes eligible entries one year after expiration, or one year after manual archival. A page with an unpublished draft is skipped entirely until its draft is resolved. Updates use the published document revision so concurrent edits are not silently overwritten. Calendar events pulled from the Lions Gate Trio website are not modified.

The scheduled GitHub Actions workflow only runs once it is on the repository's default branch and GitHub Actions is enabled. Configure repository Actions variables `NEXT_PUBLIC_SANITY_PROJECT_ID` and `NEXT_PUBLIC_SANITY_DATASET`, and the repository Actions secret `SANITY_API_WRITE_TOKEN` with a Sanity token authorized to edit the two page documents. Keep the token out of the repository and logs. GitHub may delay scheduled runs, so deletion can occur after, rather than exactly at, the one-year mark.

To inspect eligible items without changing content, run `node --env-file=.env.local scripts/cleanup-expired-listings.mjs`. The `--apply` flag performs removal. Review the dry-run output and current drafts first. The Studio's document history may help recover changes, depending on the project's history retention.
