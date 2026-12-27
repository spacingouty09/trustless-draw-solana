# Fairseed: project plan

Last checked against the code on 2026-12-27, at commit `770c2d2`.

This is the record of what exists, why it was built that way, and what is left. Update it whenever a detail is worth keeping. Where this file and the code disagree, the code is right and this file needs fixing.

Details live elsewhere: [README.md](README.md) (user guide and devnet proof), [architecture.md](architecture.md) (design), [appidea.md](appidea.md) (positioning and platform tiers), [social-protocols-research.md](social-protocols-research.md).

Statements marked **[unconfirmed]** could not be checked from the repository.

## What it is

Fairseed is a social giveaway platform on Solana. An organizer commits a prize, entrants complete social actions that are checked against the platform's API, winners are drawn in a way others can check, and payouts are public.

- **Names:** the product was called ChainDraw, and this repository was earlier called `luckydraw-onchain` **[unconfirmed]**. The on-chain program and the `chaindraw:` message prefixes keep the old name on purpose.
- **Code:** all of it is in this repository. Older notes place it in a `/chaindraw` folder of `solana-workshop-kit`; that folder does not exist, and that repository's README is only a short ChainDraw description.
- **Site:** https://luckydraw.y09.space, with campaigns at `/campaigns`.

## The most important fact

There are two separate implementations, and they are not connected:

| | Web app (what users touch) | Anchor program (`programs/chaindraw`) |
|---|---|---|
| Prize | A Memo transaction stating the amount. No funds are locked | SOL held by the campaign account, which has no private key |
| Entry | A Postgres row | An on-chain `Entry` account |
| Draw | The organizer clicks; the server generates a random seed | Anyone can trigger it; uses a future slot's hash |
| Payout | The organizer clicks per winner; sends a memo and 0.0001 SOL, not the prize | Anyone can trigger it; pays the winner's SOL share |

Nothing in `src/` calls the program. Until that changes, the web app does not deliver the locked prize, trustless draw or automatic payout that the landing page and the README guide describe.

## What is built

### Web app
- TanStack Start, React 19, Supabase Postgres, hosted on Vercel.
- Landing page, campaign list, event page, organizer dashboard, support page.
- Mastodon: OAuth sign-in, then favourite, boost and follow checks through public API endpoints.
- Farcaster: Sign In With Farcaster, then like, recast and follow checks through Neynar. A verified Solana address on the profile fills in the payout wallet.
- A multi-platform data model (`campaign_actions`, `action_completions`, linked identities). A new platform needs an adapter plus branches in `createEvent` and `joinEvent`.
- Organizer actions (commit, draw, record payout) need a wallet signature less than 5 minutes old.
- A server-side Solana RPC proxy that keeps the provider key out of the browser.

### On-chain program
- Six instructions: `create_campaign`, `join_campaign`, `request_draw`, `resolve_draw`, `claim_prize`, `close_entry`.
- Campaigns end at a set time or at a target number of entries. SOL prizes only, up to 50 winners, equal shares.
- 31 tests in `programs/chaindraw/tests/chaindraw.rs`, mostly for cases that must fail. They were counted, not run, for this update.
- Deployed to devnet as `mVfGuxEb9jWRWpf2n7wzRmEESqdvCWaBx9zQCALuJWz`, last upgraded 2026-10-17. README.md lists the full demo campaigns **[not rechecked on chain for this update]**.
- Scripts to run a demo campaign, verify any campaign from chain data, and close old entries.

## Main design decisions

| Decision | Why |
|---|---|
| Prize held by a program-owned account | A generated wallet would leave someone holding a private key |
| Fixed Delegation not used | It is an allowance and does not lock funds. It survives only in a TODO and in page copy |
| Draw uses the hash of a slot about 40 slots ahead | Nobody knows it when it is committed. Weaker than a VRF, because the validator producing that slot has some influence. ORAO's SDK did not work with this Anchor version |
| The hash used is stored on the campaign | Public RPC cannot return it later, so the draw could not otherwise be recomputed |
| A backend verifier signs each on-chain entry | Social checks happen off chain. **This stays a trust gap:** a dishonest verifier could admit false entries |
| Entrants pay no fees on chain | The verifier pays the fee and the entry's rent, but the entrant must still sign |
| Entry rent is recoverable after a grace period | At least 2 days, 30 by default, fixed at creation. Unpaid winners cannot be closed |
| Position as provable giveaways, not a bot filter | The checks prove an action happened, not that the account is a real person |

## What is unfinished

### 1. Site availability
On 2026-12-27 `/campaigns` was reported returning a 500 error while the Supabase project was paused. The pause is the likely cause **[unconfirmed until it is restored]**.

### 2. Connect the web app to the program (milestone M2)
Replace the memo commitment, server seed and manual payout. This also needs a funded verifier key on the server, and something to trigger draws and payouts. Most later work depends on it.

### 3. Fix before real money is involved
Found by reading the code; not reproduced by a test.

On-chain program:
- **Prize can be locked forever if there are too few entries.** A time-based campaign with fewer entries than winners can never be drawn. A `Cancelled` state exists, but no instruction cancels or refunds.
- **Prize can be locked forever if a draw is missed.** If `resolve_draw` does not run while the slot's hash is available (the last 512 slots), or that slot produced no block, the campaign stays in `Drawing`. `request_draw` only accepts `Open`, so it cannot be retried.
- `start_time` is stored but `join_campaign` does not enforce it.
- Devnet runs the `short-grace` testing build. It must never go to mainnet.

Web app, if the current flow stays in use:
- `commitPool` and `recordPayout` store a transaction signature without checking it on chain.
- `drawAndPay` does not check the cutoff, so an organizer can draw early.
- The 32-byte seed is reduced to 32 bits before the shuffle.
- `delegation_pda` holds the commit transaction's signature, so the "Delegation PDA" link is wrong.
- Mastodon checks read at most 8 pages of 80 accounts, so entrants on popular posts can be wrongly refused.

### 4. Planned features
- NFT entry tickets. The `mpl-core` dependency is added but unused.
- SPL token prizes such as USDC. The web form accepts any token name, but the program pays only SOL.
- A VRF for the draw.
- Entry-count endings in the web app, which supports only a cutoff time today.
- Bluesky, then reply-code checks, then Telegram, Discord, Reddit and YouTube.
- An `/mcp` endpoint for AI agents. The landing page shows a command for it, but no such route exists.
- Email for support-page suggestions. They are only saved to the database.
- Mainnet launch.

### 5. Open on GitHub
- Issue 3 "smart contract", issue 4 "cross protocol support", issue 5 "agentic mcp/skill". All have a title only.
- Pull request 2, Vercel Web Analytics, open since August. Cloudflare Web Analytics has since been added, so it may no longer be needed.

## Open questions

1. **Mastodon or X for checking engagement?** Not settled.
   - The code supports Mastodon and Farcaster. There is no X or Grok code.
   - Mastodon was chosen first because its public engagement data needs no paid access.
   - Later notes look at checking likes, reposts and comments on X through Grok. Whether Grok can reliably prove that a given account did a given action is **[unconfirmed]**.
   - `appidea.md` puts X in tier 3 until revenue covers its API cost. The price it quotes is **[unconfirmed]**.
   - This could be "both": X can be another adapter beside the existing ones.
2. **How should a stuck campaign be recovered?** Options include refunding the organizer, allowing the draw to be requested again, or drawing fewer winners.
3. **Is the slot-hash draw enough for mainnet, or is a VRF required first?**
4. **Who runs the verifier, and how is its honesty checked?**
5. **Should the page copy change before M2?** The landing page describes locked prizes, NFT tickets and automatic payout as working today.

## Corrections to older documents

| Older statement | What the code shows |
|---|---|
| Code is in `/chaindraw` of `solana-workshop-kit` | It is in this repository |
| Next.js Pages router | TanStack Start |
| Anchor 0.30.1 | `anchor-lang` 1.1.2 |
| Prizes are committed with Fixed Delegation | Memo transaction in the app, program-owned account on chain |
| `@solana/subscriptions` is in use | It is not a dependency |
| Mastodon only | Mastodon and Farcaster |
| Participants never sign | They sign to join on chain |
| README guide: deposit, automatic draw and automatic payout | True of the program, not of the web app |
| `architecture.md`: 5 migrations, Mastodon-only entry flow | 8 migrations, and entries are driven by `campaign_actions` |
| `appidea.md`: the on-chain draw is VRF-backed | It uses a delayed slot hash |

The README, `architecture.md`, `appidea.md` and page copy have not been changed to match.
