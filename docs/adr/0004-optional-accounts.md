# 0004. Optional accounts for the community; logs stay on the phone

- **Status:** Accepted. Replaces [0002](0002-no-user-accounts.md)
- **Date:** 2027-01-01

## Context

Loobly will have a discussion area, and a toilet map that users update. Both need to know who posted, so people can be reported, blocked and allowed to delete their content. Logs are health data and don't need a server.

## Decision

Accounts are optional, and only for the discussion area and for changing the toilet map. Tracking and viewing the map work without one. Accounts use Supabase in the Ireland region, with row-level security on every table.

Logs stay in the encrypted phone database (ADR 0001), with no code path to the server: server code lives in `community/`, never imports log code, and a test enforces it. Purchases stay with Google Play through RevenueCat, with an anonymous ID that isn't linked to the account. All gating still goes through `useEntitlement()`.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| No accounts (0002) | Most private, no server | No safe discussion area or user-updated map |
| Optional community account | Tracking stays private; posts have an owner | Server, moderation, GDPR duties |
| One account for everything | Sync and backup | Health logs on a server |

## Consequences

- A data protection impact assessment comes before any account code. A privacy notice, community rules and moderation are needed before launch.
- Posts can reveal health information, and a nickname tied to an email address is still personal data: clear consent, and only logged-in members can read.
- Users may think logging in backs up their logs. The app must say it doesn't. Moving phones still needs the encrypted backup file.
- Deleting an account must work in the app and on the web, and really erase the data. Toilet edits stay, with no link to the person.
- Restoring Pro doesn't restore logs (unchanged from 0002).
