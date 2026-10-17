// Independent check of a ChainDraw campaign from public chain data only — no
// Fairseed backend or database involved.
//
//   node scripts/verify-campaign.mjs <campaign> [wallet]
//
// Without a wallet: recomputes the draw from the campaign account.
// With a wallet: also shows that wallet's entry — from the live account while
// it exists (always, until results are out plus the grace period), and from
// the EntryCreated record in its join transaction, which outlives close_entry.
// Exits non-zero if anything doesn't add up. Env: RPC_URL (default devnet).
import { PublicKey } from "@solana/web3.js";
import {
  PROGRAM_ID,
  conn,
  decodeEntry,
  entryPda,
  explorerUrl,
  fetchCampaign,
  fmtDuration,
  fmtTime,
  historyOf,
  readTransaction,
  recomputeWinners,
} from "./lib/chaindraw.mjs";

const [campaignArg, walletArg] = process.argv.slice(2);
if (!campaignArg) {
  console.error("usage: node scripts/verify-campaign.mjs <campaign> [wallet]");
  process.exit(2);
}

async function checkDraw(campaign, c) {
  console.log(`Campaign ${campaign.toBase58()}`);
  console.log(`  ${explorerUrl("address", campaign.toBase58())}`);
  console.log(`  state ${c.state}, ${c.entryCount} entries, ${c.numWinners} winner(s)`);
  if (c.closeGracePeriod != null) {
    console.log(`  close grace period: ${fmtDuration(c.closeGracePeriod)} after the draw`);
  }
  if (c.state !== "Completed") {
    console.log("  draw: not resolved yet — no entry can be closed before it is");
    return true;
  }
  if (!c.randomness || c.randomness.equals(Buffer.alloc(32))) {
    console.log(
      "  draw: created before the program stored its randomness — can't be recomputed from the account alone",
    );
    return true;
  }
  const recomputed = recomputeWinners(c.randomness, c.entryCount, c.numWinners);
  const match = recomputed.join() === c.winnerIndices.join();
  console.log(`  draw: slot ${c.randomnessTargetSlot}, randomness ${c.randomness.toString("hex")}`);
  console.log(
    `  winning entry_index: [${c.winnerIndices}] — recomputed [${recomputed}] ${match ? "✓ matches" : "✗ MISMATCH"}`,
  );
  console.log(
    `  resolved ${fmtTime(c.completedAt)}; entries closable from ${fmtTime(c.completedAt + c.closeGracePeriod)}`,
  );
  return match;
}

async function checkEntry(campaign, c, wallet) {
  const entry = entryPda(campaign, wallet);
  console.log(`\nEntry for ${wallet.toBase58()}`);
  console.log(`  address ${entry.toBase58()}`);

  const info = await conn.getAccountInfo(entry);
  const live = info?.owner.equals(PROGRAM_ID) ? decodeEntry(info.data) : null;

  // The entry's address stays in transaction history after the account is
  // closed, so this finds its join, payout and close transactions either way.
  const txs = [];
  for (const sig of await historyOf(entry)) txs.push(await readTransaction(sig));
  const joinTx = txs.find((t) =>
    t?.events.some((e) => e.name === "EntryCreated" && e.entry.equals(entry)),
  );
  const record = joinTx?.events.find((e) => e.name === "EntryCreated");
  const claimTx = txs.find((t) => t?.instructions.includes("claim_prize"));
  const closeTx = txs.find((t) => t?.instructions.includes("close_entry"));

  if (!live && !record) {
    console.log("  no entry for this wallet in this campaign");
    return false;
  }

  let ok = true;
  if (live) {
    console.log(
      `  live account: entry_index ${live.entryIndex}, joined ${fmtTime(live.joinedAt)}, claimed ${live.claimed}`,
    );
  } else {
    console.log(
      `  live account: closed${closeTx ? ` (tx ${closeTx.signature})` : ""} — the join record below is the permanent copy`,
    );
  }
  if (record) {
    console.log(`  join record (tx ${joinTx.signature}):`);
    console.log(`    entry_index ${record.entryIndex}, joined ${fmtTime(record.joinedAt)}`);
    console.log(`    verification hash ${record.verificationHash.toString("hex")}`);
    const belongs = record.participant.equals(wallet) && record.campaign.equals(campaign);
    const agrees =
      !live ||
      (live.entryIndex === record.entryIndex &&
        live.joinedAt === record.joinedAt &&
        live.verificationHash.equals(record.verificationHash));
    if (!belongs || !agrees) {
      console.log("    ✗ join record doesn't match the entry");
      ok = false;
    } else if (live) {
      console.log("    ✓ matches the live account");
    }
  } else {
    console.log("  join record: none — this entry was created before join_campaign logged entries");
  }

  const index = record?.entryIndex ?? live.entryIndex;
  if (c.state !== "Completed") {
    console.log("  result: waiting for the draw");
  } else if (!c.winnerIndices.includes(index)) {
    console.log(`  result: entry_index ${index} did not win`);
  } else if (claimTx || live?.claimed) {
    console.log(`  result: WON — paid${claimTx ? ` (tx ${claimTx.signature})` : ""}`);
  } else {
    console.log("  result: WON — prize not paid out yet");
  }
  return ok;
}

async function main() {
  const campaign = new PublicKey(campaignArg);
  const c = await fetchCampaign(campaign);
  let ok = await checkDraw(campaign, c);
  if (walletArg) ok = (await checkEntry(campaign, c, new PublicKey(walletArg))) && ok;
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
