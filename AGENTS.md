## Review guidelines

Report only defects introduced by this change. Give the failing scenario and impact, citing one changed line per root cause. Write the review in Simplified Chinese.

- Check command exit codes, precedence of flags and configuration, timezone boundaries, stale cursors, account-specific cache data and accidental writes.
- Keep credentials, raw responses and memo content out of reviews. Use synthetic examples only. For Issue automation, check that untrusted text cannot become instructions, mentions or links.
