// Permissionless cranker for close_entry: once a campaign's draw has completed
// and its close grace period has passed, closes its entry accounts so their
// rent deposits go back to the campaign's verifier (the account that paid
// them). The program fixes that destination — whoever runs this only pays
// transaction fees. Winners are skipped until their prize has been paid.
//
//   node scripts/close-entries.mjs <campaign> [--dry-run]
//
// Env: RPC_URL (default devnet), KEYPAIR (fee payer, default ~/.config/solana/id.json).
import { PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import {
  closeEntryIx,
  clusterTime,
  conn,
  fetchCampaign,
  fetchLiveEntries,
  fmtTime,
  loadKeypair,
} from "./lib/chaindraw.mjs";

const BATCH = 10; // close_entry instructions per transaction

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const campaignArg = args.find((a) => !a.startsWith("--"));
if (!campaignArg) {
  console.error("usage: node scripts/close-entries.mjs <campaign> [--dry-run]");
  process.exit(2);
}

async function main() {
  const campaign = new PublicKey(campaignArg);
  const c = await fetchCampaign(campaign);
  const entries = await fetchLiveEntries(campaign);
  console.log(`Campaign ${campaign.toBase58()}: ${c.state}, ${entries.length} live entries`);

  if (c.closeGracePeriod == null) {
    console.log(
      "Created before close_entry existed — its entries can't be closed by this program version.",
    );
    return;
  }
  if (c.state !== "Completed") {
    console.log("Nothing to close: entries stay open until the draw completes.");
    return;
  }

  const unpaid = entries.filter((e) => c.winnerIndices.includes(e.entryIndex) && !e.claimed);
  for (const e of unpaid) {
    console.log(
      `  skip ${e.address.toBase58()}: winner (entry_index ${e.entryIndex}) not paid yet — run claim_prize first`,
    );
  }
  const closable = entries.filter((e) => !unpaid.includes(e));

  const closableAt = c.completedAt + c.closeGracePeriod;
  const now = await clusterTime();
  if (now < closableAt) {
    console.log(
      `Grace period runs until ${fmtTime(closableAt)} (cluster time now ${fmtTime(now)}) — nothing closable yet.`,
    );
    return;
  }
  if (closable.length === 0) {
    console.log("No entries to close.");
    return;
  }

  const rent = closable.reduce((sum, e) => sum + e.lamports, 0);
  console.log(
    `${closable.length} entries closable, returning ${rent / 1e9} SOL to verifier ${c.verifier.toBase58()}`,
  );
  if (dryRun) {
    for (const e of closable)
      console.log(`  would close ${e.address.toBase58()} (entry_index ${e.entryIndex})`);
    return;
  }

  const payer = loadKeypair();
  for (let i = 0; i < closable.length; i += BATCH) {
    const batch = closable.slice(i, i + BATCH);
    const tx = new Transaction().add(
      ...batch.map((e) =>
        closeEntryIx({ campaign, entry: e.address, verifier: c.verifier, caller: payer.publicKey }),
      ),
    );
    const sig = await sendAndConfirmTransaction(conn, tx, [payer], { commitment: "confirmed" });
    console.log(
      `[ok] closed ${batch.length} (entry_index ${batch.map((e) => e.entryIndex)}): ${sig}`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
