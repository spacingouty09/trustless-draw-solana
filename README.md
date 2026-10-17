# Fairseed — How to Use

*Formerly ChainDraw — the on-chain program keeps that name (`programs/chaindraw`).* The site root [luckydraw.y09.space](https://luckydraw.y09.space) is the product landing page; the live campaign list is at [`/campaigns`](https://luckydraw.y09.space/campaigns).

## Organizer Guide — Create → Commit → Draw → Pay

**1. Connect wallet**
- Connect Phantom or Solflare
- This wallet becomes the campaign's organizer identity — all privileged actions later require signing a proof with this same key

**2. Create the campaign**
- Paste the social post URL you want engagement on (Mastodon, Farcaster, and more platforms over time)
- Set the prize token + total amount, and the number of winners
- Choose the ending trigger — pick one:
  - **Time-based:** the campaign closes automatically at a set cutoff date/time
  - **Response-based:** the campaign closes automatically the moment a target entry count is reached (e.g., "close after 500 valid entries")
- Choose required actions: favourite, boost/repost, follow
- Campaign is saved as a draft — not yet visible to entrants

**3. Commit the prize**
- Fairseed generates a dedicated wallet for the campaign — a program-controlled address that no one, including the organizer, holds a private key to
- This wallet address is public from the moment the campaign is created — anyone can look it up on an explorer
- Transfer the full prize amount into that wallet as a real, verifiable on-chain deposit
- The campaign only goes live once that deposit is confirmed on-chain
- Anyone can independently check the wallet's balance and see the prize is genuinely funded, before a single entry exists

**4. Campaign goes live**
- Now visible in the public campaign list at `/campaigns`
- Participants can discover it, sign in, complete actions, and enter

**5. Monitor entries**
- The organizer dashboard shows live entrant count and the verification log (which actions each entrant passed)
- No action needed here — verification happens automatically per entrant

**6. Campaign closes automatically**
- Time-based campaigns stop accepting entries at the cutoff
- Response-based campaigns stop the moment the target entry count is reached — first-come, capped-response
- Either way, closing is a rule the system enforces, not something the organizer decides in the moment

**7. The draw runs on its own — nobody signs anything**
- Once the campaign closes, the system commits to a specific future point on the Solana chain *before* that point's outcome exists anywhere, then reads the result back once it does
- That outcome is expanded into the winner list — nobody, not even the organizer, could have known or influenced it in advance
- Anyone can independently recompute the same result and confirm the winner list matches

**8. Review winners**
- The dashboard shows the winner list, each with an entry index that's checkable against the on-chain draw result

**9. Winners get paid — also no signing required**
- Payout is a separate, permissionless step from the draw itself: anyone can trigger it on a winner's behalf (not just the organizer), and funds can only ever land on that winner's own wallet — there's no way to redirect them, regardless of who submits the payout
- Each winner's exact share (prize ÷ number of winners) moves directly from the campaign's dedicated wallet to their wallet; a winner can't be paid twice
- Each payout's transaction signature is public and shown next to the winner's entry
- There is no separate "claim" step for the winner to take — payout happens without them clicking anything

## Participant Guide — Discover → Enter → Win

**1. Discover a campaign**
- Find it on Fairseed's public campaign list (`/campaigns`), or via the organizer's own social post

**2. Sign in with your platform identity**
- Sign in with the relevant platform (Mastodon instance login, Sign In With Farcaster, and more over time)
- Your handle/instance comes from the platform's own login — never typed in by you, so it can't be spoofed

**3. Set your payout wallet**
- Enter your Solana wallet address, or let it auto-fill from your profile where supported (e.g. Farcaster pulls your verified Solana address automatically)

**4. Complete the required actions**
- Actually favourite/boost/follow on the real platform — this gets checked, not just assumed

**5. Hit "Enter"**
- Fairseed checks each required action against the platform's own API in real time
- **Pending state:** "issuing your ticket" — the entry button disables, your transaction is submitted but not yet confirmed
- **Success state:** "you're in the draw" — shown only after on-chain confirmation, with a transaction signature linked to an explorer so you can verify it yourself
- Trying to enter twice with the same wallet or handle fails outright

**6. Wait for the draw**
- Nothing to do. Once the campaign closes, the draw runs and the random seed used is published

**7. Verify the draw yourself**
- Take the published seed, run the same shuffle logic, and confirm the winner list matches — you don't have to take the organizer's word for it

**8. If you win: get paid automatically**
- The prize lands directly in your wallet from the campaign's dedicated wallet — no claim link, no message asking for a seed phrase, nothing to click
- The payout transaction signature is public — check it on an explorer to confirm you actually received it

## Devnet verification

The Anchor program backing all of the above is deployed and live on Solana **devnet**, and a full
campaign — create → join → draw → payout — has already been run end-to-end. Everything below is
independently checkable by anyone, using only public devnet RPC calls — no repo, no machine, no
private key needed, only the addresses and signatures listed here.

### Deployment

| | |
|---|---|
| Program ID | `mVfGuxEb9jWRWpf2n7wzRmEESqdvCWaBx9zQCALuJWz` |
| Cluster | devnet |
| Explorer | [program](https://explorer.solana.com/address/mVfGuxEb9jWRWpf2n7wzRmEESqdvCWaBx9zQCALuJWz?cluster=devnet) |
| Source | [`programs/chaindraw/src`](programs/chaindraw/src) |
| Last upgrade | 2026-10-17, slot `511994754` — [`kNVQBHdQRmSByhEVRRxzLw7sePgRZMdWsUx7Fb5teoNRd8KT6eFCqpTkQ2XEeCoTXguRbtstCkL8vVMCYHcFbjV`](https://explorer.solana.com/tx/kNVQBHdQRmSByhEVRRxzLw7sePgRZMdWsUx7Fb5teoNRd8KT6eFCqpTkQ2XEeCoTXguRbtstCkL8vVMCYHcFbjV?cluster=devnet) |
| Deployed binary | 249,424 bytes, SHA-256 `92795dfc3a2c0c61a2069e21578e6bf8aa47e16a94909d2f7309e3977bbf08ba` (`anchor build -- --features short-grace` with solana-cargo-build-sbf 3.1.10, platform-tools v1.52) |

Devnet runs a **testing build**: the same code as a normal build except that the minimum close
grace period is 60 seconds instead of 2 days, so the whole entry lifecycle can be tried in minutes
(see [Checking your entry](#checking-your-entry-before-and-after-results)). A normal build of this
commit is SHA-256 `2806b106…a4b70c`. The program's IDL on devnet is current.

### The demo campaign

Run via [`scripts/devnet-demo.mjs`](scripts/devnet-demo.mjs) — a standalone script using only
`@solana/web3.js`, no Anchor TS SDK. Re-run it yourself (`node scripts/devnet-demo.mjs`, after
funding a devnet wallet at `~/.config/solana/id.json`) to produce a fresh campaign with the exact
same logic.

| | |
|---|---|
| Campaign PDA | `6nn8vv5cZ2FeqBqM6TCz6qK4NFmzGYgnTboaSZGQppVA` |
| Explorer | [campaign account](https://explorer.solana.com/address/6nn8vv5cZ2FeqBqM6TCz6qK4NFmzGYgnTboaSZGQppVA?cluster=devnet) |
| Prize | 0.02 SOL, 2 winners, 3 entries (response-based ending trigger — closes on the 3rd join) |
| Close grace period | 30 days — entries closable from 2026-11-16 06:29:10 UTC |
| Authority (creator) | `FUf1fwMNDgY2ocXfpxysb5xg9MujVWy6cT5Lk999tKru` |
| Verifier | `5UDHpjEmHDaw6n81uGNTXXq5K3xWHAcgVG5g6jStdLXx` |
| Cranker (permissionless caller for the draw + payouts) | `9XXbQaxayo9iAFvAG7qLCmc9DxmzpeQ1UNfgpFpqX39X` |
| Participant 0 | `HwNGv67R2VLfC1911iV3C2sBN3NiJK7Cn5L7JXSVc61J` — **won** |
| Participant 1 | `4uXehDEx9ma1S9nd3KHr7xFoQcvSYE3qPWcMy7atKiqE` |
| Participant 2 | `BxqUnc5hRRsu4bv5hYYiS3qgRMt4bckXYDMD1rXdJJnc` — **won** |

**Every transaction, in order:**

1. `create_campaign` — [`26oJu5MBUMdEdoXdouH1ksJp2uLp7scEXMPwkuUomS9mUwyUpz6BPFiHrHG8MV4Q5EwrG49eWxmA59EcizvX7LHK`](https://explorer.solana.com/tx/26oJu5MBUMdEdoXdouH1ksJp2uLp7scEXMPwkuUomS9mUwyUpz6BPFiHrHG8MV4Q5EwrG49eWxmA59EcizvX7LHK?cluster=devnet)
2. `join_campaign` (participant 0) — [`4XoWgZL8DEDnVEa3RBzuHto8d2D1exZdzk6iNeArbNi6Sq51g3EfYxq3v6wU4imNx4ZKHzuDzHarZUb2NftKmADm`](https://explorer.solana.com/tx/4XoWgZL8DEDnVEa3RBzuHto8d2D1exZdzk6iNeArbNi6Sq51g3EfYxq3v6wU4imNx4ZKHzuDzHarZUb2NftKmADm?cluster=devnet)
3. `join_campaign` (participant 1) — [`58dJfBqHMuAZRLxXX24VcDiEQB8UFGWUJSq1Gnh2hdNesScFUvH2XySnWAuWR2J5RmL9A36JhzWYnyJAHdsdfewh`](https://explorer.solana.com/tx/58dJfBqHMuAZRLxXX24VcDiEQB8UFGWUJSq1Gnh2hdNesScFUvH2XySnWAuWR2J5RmL9A36JhzWYnyJAHdsdfewh?cluster=devnet)
4. `join_campaign` (participant 2, fills the campaign — no more entries possible after this) — [`px4n5LnT3MntS2bgpnbaXAsewkwEc2NVfQaXVvAnS44Hvek69XsaTK6XnRGTYceAYXmwSQuijPifJDCbLFZySdQ`](https://explorer.solana.com/tx/px4n5LnT3MntS2bgpnbaXAsewkwEc2NVfQaXVvAnS44Hvek69XsaTK6XnRGTYceAYXmwSQuijPifJDCbLFZySdQ?cluster=devnet)
5. `request_draw` (commits to future slot `511982964`) — [`4fFfkHhvhZgbQe9Asa3rWvijmXk6UdFxXdrdDUkr3rhAxnYfPiuFh5a6dwN6GZksvGH8gPby9HsCbo3RWnRdASYG`](https://explorer.solana.com/tx/4fFfkHhvhZgbQe9Asa3rWvijmXk6UdFxXdrdDUkr3rhAxnYfPiuFh5a6dwN6GZksvGH8gPby9HsCbo3RWnRdASYG?cluster=devnet)
6. `resolve_draw` (reads slot `511982964`'s hash, stores it, computes winners) — [`3V3cpX6fL9BdG8jtesyr4EUUfVYRTu78XdpHtr11YhL1He8WJPpLCXZKFPgR4egqg9UmQz3HYaV95TUrZSmcUXS5`](https://explorer.solana.com/tx/3V3cpX6fL9BdG8jtesyr4EUUfVYRTu78XdpHtr11YhL1He8WJPpLCXZKFPgR4egqg9UmQz3HYaV95TUrZSmcUXS5?cluster=devnet)
7. `claim_prize` (participant 0, +0.01 SOL) — [`5nuh7qnTrvAJvMNvh4mBhtWzZkdAFH6jQyHQFDJDkXqL4tUqimZNm2kb7Wkq1mNNm8AzrQ8mAyB7Y5iUdZkHdPLg`](https://explorer.solana.com/tx/5nuh7qnTrvAJvMNvh4mBhtWzZkdAFH6jQyHQFDJDkXqL4tUqimZNm2kb7Wkq1mNNm8AzrQ8mAyB7Y5iUdZkHdPLg?cluster=devnet)
8. `claim_prize` (participant 2, +0.01 SOL) — [`zDgywhzxQ3CCoGRYWptF8noCzBSNKJ6omnnfzAH7SPpXxqcWd7zBjYCJNerzb5Q6GvNVGC5T3FMMfdWxRxNmSZm`](https://explorer.solana.com/tx/zDgywhzxQ3CCoGRYWptF8noCzBSNKJ6omnnfzAH7SPpXxqcWd7zBjYCJNerzb5Q6GvNVGC5T3FMMfdWxRxNmSZm?cluster=devnet)

Participant 1 did not win and was never paid — nobody claimed on their behalf, and the program has
no path for anyone but a winning entry's own participant address to receive funds.

Check any participant yourself, from chain data alone:

```bash
node scripts/verify-campaign.mjs 6nn8vv5cZ2FeqBqM6TCz6qK4NFmzGYgnTboaSZGQppVA 4uXehDEx9ma1S9nd3KHr7xFoQcvSYE3qPWcMy7atKiqE
```

The first demo campaign, run on the M1 build before this upgrade, is
[`3LbqRK5MgwSgQFjaHkQWHoi2N7HahSi1rLr6ZKTMmgFh`](https://explorer.solana.com/address/3LbqRK5MgwSgQFjaHkQWHoi2N7HahSi1rLr6ZKTMmgFh?cluster=devnet).
It predates stored randomness and entry records, which is why its draw can't be recomputed from
chain data alone (see below).

### Closing entries: the 1-minute test campaign

A second campaign, run with `ENTRY_CLOSE_GRACE_PERIOD=1m node scripts/devnet-demo.mjs`, shows an
entry's whole life on devnet, including `close_entry`:

| | |
|---|---|
| Campaign PDA | [`88gSFV252GXbvTjRCEqkFn1XAy2THjd3GuG4rYcnm4Vj`](https://explorer.solana.com/address/88gSFV252GXbvTjRCEqkFn1XAy2THjd3GuG4rYcnm4Vj?cluster=devnet) |
| Close grace period | 1 minute — draw resolved 07:17:27 UTC, entries closable from 07:18:27 UTC |
| Verifier (rent refund destination) | `48xCRkzcHFxtztQm1LtRk1JHcQJDSVEWAEDZRpYxK6Y5` |
| Participant 0 | `Hgkif6oRjgsHdZnXPd9DizCiXZWezqNFacZRF2zc1R3P` — **won**, paid |
| Participant 1 | `EMQm5y9rMEi6RPHG74p2MM39tc4ZL2RXvobvEQndtFtg` |
| Participant 2 | `BDPDecNJJTEGGyZYpH7yChgwNENHjUtnFjZtTYodYAYm` — **won**, paid |
| `close_entry` ×3 | [`39rXcuvzRRSwFxp1LfcqFe4atgJjQBW8e5FYu5KG3ZZuQSfQ2hhV7mFwPF9TLVF1nxQ6T7fHdiK9gi7VjuypDUiX`](https://explorer.solana.com/tx/39rXcuvzRRSwFxp1LfcqFe4atgJjQBW8e5FYu5KG3ZZuQSfQ2hhV7mFwPF9TLVF1nxQ6T7fHdiK9gi7VjuypDUiX?cluster=devnet) |

`scripts/close-entries.mjs` refused while the minute was still running, then closed all three
entries in one transaction once it had passed. The verifier's balance rose by exactly the three
deposits (3,749,040 lamports) while the cranker paid the fee. All three entry accounts are gone, and
each participant can still check their entry from its join record:

```bash
node scripts/verify-campaign.mjs 88gSFV252GXbvTjRCEqkFn1XAy2THjd3GuG4rYcnm4Vj EMQm5y9rMEi6RPHG74p2MM39tc4ZL2RXvobvEQndtFtg
```

### How winners actually get paid

`claim_prize` is a separate instruction from the draw itself, and it's worth understanding why:
`resolve_draw` only decides *who* won (writes `Campaign.winner_indices`) — it doesn't move any
money. Payout is a distinct, per-winner step, on purpose:

- **Permissionless, per winner.** Anyone can call `claim_prize` on behalf of a specific winning
  `Entry` — the winner doesn't have to click anything or even be online. In transactions #7 and #8
  above, the same `cranker` keypair that requested and resolved the draw also triggered both
  payouts; the winning *participants themselves never signed or paid a single transaction* in this
  campaign. Funds only ever land on `entry.participant` — the `claim_prize` caller can be anyone,
  but the destination is fixed by the on-chain `Entry` record, not by whoever happens to call it.
- **Exact split, no rounding surprises.** Each payout is `prize_amount / num_winners` in integer
  lamports — here, `20_000_000 / 2 = 10_000_000` lamports (0.01 SOL) per winner, matching the
  `+0.01 SOL` observed on both participant balances. Any remainder from an uneven split (e.g. an
  odd `prize_amount`) simply stays in the campaign vault rather than being distributed unevenly.
- **Can't be double-paid.** Each `Entry` account has a `claimed` flag the program sets on first
  successful payout; a second `claim_prize` call on the same entry is rejected outright
  (`AlreadyClaimed`) rather than silently doing nothing or double-spending the vault — this is
  enforced by the program, not by whoever happens to be running the cranker.
- **Can't be paid to the wrong wallet.** The instruction's `participant` account is constrained to
  equal `entry.participant` — there's no way to redirect a winner's payout to a different address,
  regardless of who submits the `claim_prize` transaction or what account list they attempt to pass.

### Checking your entry, before and after results

Every entry is an on-chain `Entry` account at an address derived from the campaign and the
participant's wallet, so anyone can look it up. `node scripts/verify-campaign.mjs <campaign> <wallet>`
does it from public chain data alone.

- **While you wait for results, your entry is a live account and nothing can remove it.**
  `close_entry` is rejected until the draw has completed (`DrawNotCompleted`).
- **After results, it stays live for the campaign's grace period.** Each campaign fixes its own
  `close_grace_period` at creation: it's on the campaign account before anyone enters, and nobody
  can shorten it later. The program enforces a 2-day minimum; new campaigns default to 30 days
  (`ENTRY_CLOSE_GRACE_PERIOD`, see `architecture.md` → Configuration). The devnet deployment is a
  testing build with a 60-second minimum instead, so the whole lifecycle can be tried in minutes.
- **Then it can be closed, to return its rent.** An entry account holds a rent deposit of about
  0.00125 SOL, paid by the verifier when the participant joined. `close_entry` returns it to the
  verifier and nowhere else; the program fixes the destination. It's a permissionless crank like
  the draw and payouts: `node scripts/close-entries.mjs <campaign>`. A winning entry can't be
  closed until its prize is paid (`PrizeNotClaimed`).
- **The record outlives the account.** `join_campaign` records an `EntryCreated` event (wallet,
  `entry_index`, verification hash, join time) in the join transaction itself, and the entry's
  address keeps its transaction history after the account is closed. `verify-campaign.mjs` reads
  the live account while it exists and that join record either way, and checks they agree.

Both events are written with Anchor's `emit_cpi!`, as instruction data in the transaction rather
than log lines, which RPC nodes can truncate. An event only counts if it was invoked on this
program and signed by its event authority, which no other program can do. Reading a closed entry's
record means reading transaction history, so for old campaigns use an RPC that keeps full history.

### Recompute the draw yourself — the actual trust claim

The draw isn't "trust us, the backend picked fairly" — it's recomputable by anyone from public
on-chain data:

1. The campaign account's `randomness_target_slot` field (committed by `request_draw`, **before**
   that slot existed — so nobody, including the campaign's own creator, could have known its hash
   in advance).
2. That slot's hash as the program read it from the `SlotHashes` sysvar
   (`SysvarS1otHashes111111111111111111111111111`), not something any program controls.

Point 2 has a catch the M1 program didn't handle. `SlotHashes` only holds the most recent 512
slots (a few minutes), and the hash it holds isn't the one public RPC returns for that slot later.
For the first demo campaign, `getBlock(486625189)` gives `3e68acc2…5fb3`, not the `3865ac96…7df1`
its draw used, so that draw can only be checked against a hash someone captured at the time. The
program now stores the hash it used on the campaign account (`randomness`) and records it again in
a `DrawResolved` event, so the whole check runs from chain data alone:

```bash
node scripts/verify-campaign.mjs <campaign-address>
```

For the demo campaign above, by hand:

```
target_slot = 511982964
randomness  = df73497497eeb7a0ee10e9273693f7130ee81f531b5fee66d82357e877e0d95e   (Campaign.randomness)

for i in 0, 1, 2, ... until num_winners (2) distinct picks:
  candidate = sha256(randomness || i as u32 LE)[0..4] as u32 LE, mod 3 (entry_count)
  skip if already picked

=> winner_indices = [0, 2]
```

This matches `resolve_draw`'s on-chain result (transaction #6 above). To read the inputs straight
from the campaign account and recompute:

```bash
node -e '
import("@solana/web3.js").then(async ({Connection, PublicKey}) => {
  const { createHash } = await import("node:crypto");
  const conn = new Connection("https://api.devnet.solana.com", "confirmed");
  const campaign = new PublicKey("6nn8vv5cZ2FeqBqM6TCz6qK4NFmzGYgnTboaSZGQppVA");
  const data = (await conn.getAccountInfo(campaign)).data;
  const entryCount = data.readUInt32LE(101), numWinners = data[105];
  const randomness = data.subarray(325, 357);
  console.log("randomness_target_slot:", data.readBigUInt64LE(107).toString());
  console.log("randomness:", randomness.toString("hex"));
  console.log("winner_indices on-chain:", [0, 1].map((i) => data.readUInt32LE(115 + 4 * i)));
  const picked = [];
  for (let i = 0; picked.length < numWinners; i++) {
    const n = Buffer.alloc(4); n.writeUInt32LE(i);
    const c = createHash("sha256").update(randomness).update(n).digest().readUInt32LE(0) % entryCount;
    if (!picked.includes(c)) picked.push(c);
  }
  console.log("recomputed:", picked);
});
'
```

(Byte offsets assume a response-based `EndingTrigger` — see `decodeCampaign()` in
`scripts/lib/chaindraw.mjs` for the general, correctly-cursor-based parser.)

### Honest trust-tier note

This is **not** VRF. `architecture.md`'s original design called for a VRF provider (ORAO), because
plain recent-slot-hash randomness is influenceable by whichever validator produces that slot.
ORAO's Rust SDK turned out to be incompatible with this project's Anchor version (see the plan
file / commit history for the full account of that attempt) as of 2026-08-22, so this milestone
ships with a **delayed SlotHashes commit-reveal** instead: `request_draw` commits to a slot roughly
20 seconds in the future, before that slot's outcome exists anywhere. This is meaningfully stronger
than "recent slot hash" (nobody can act on foreknowledge of an outcome that doesn't exist yet) but
weaker than real VRF (a validator producing that specific future slot has some influence over its
hash). Revisiting with real VRF — either once ORAO ships an Anchor-1.x-compatible release, or via a
carefully-verified raw-bytes integration — is tracked as follow-up work, not glossed over here.

### What this milestone does *not* yet cover

- NFT lottery tickets (Metaplex Core) — entries are the on-chain `Entry` PDA only, no NFT minted yet.
- SPL-token prizes — this program is SOL-only for v1.
- The live app (luckydraw.y09.space) isn't wired to this program yet — it still runs the older
  Memo-transaction commitment flow described in `architecture.md`'s "Key flows" section. That
  integration is the next milestone (M2).
- Agent-operated campaigns — a customer's own AI agent creating and running a campaign end-to-end
  isn't supported yet either; it needs M2's frontend/on-chain wiring first. The trust design already
  supports it once that lands: see `architecture.md`'s "Agent-operated campaigns" section.
