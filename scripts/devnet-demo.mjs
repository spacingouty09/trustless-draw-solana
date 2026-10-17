// One-off devnet demo/verification script for ChainDraw's Anchor program.
// Not part of the app — throwaway ops tooling to produce a replayable,
// judge-verifiable campaign (program ID + campaign PDA + every tx sig).
//
//   node scripts/devnet-demo.mjs
//
// Env: ENTRY_CLOSE_GRACE_PERIOD (default 30d; e.g. 1m against a short-grace
// testing build) sets the campaign's close grace period; RPC_URL points it at another cluster (default devnet);
// KEYPAIR is the funding authority (default ~/.config/solana/id.json).
import { Keypair, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import {
  PROGRAM_ID,
  campaignPda,
  claimPrizeIx,
  closeGracePeriodSecs,
  conn,
  createCampaignIx,
  encodeResponseCountTrigger,
  entryPda,
  explorerUrl,
  fetchCampaign,
  fmtDuration,
  fmtTime,
  joinCampaignIx,
  loadKeypair,
  recomputeWinners,
  requestDrawIx,
  resolveDrawIx,
} from "./lib/chaindraw.mjs";

async function send(signers, instructions, label) {
  const tx = new Transaction().add(...instructions);
  const sig = await sendAndConfirmTransaction(conn, tx, signers, {
    commitment: "confirmed",
  });
  console.log(`[ok] ${label}: ${sig}`);
  return sig;
}

async function main() {
  const closeGracePeriod = closeGracePeriodSecs(); // fail fast on a bad env value
  const authority = loadKeypair();
  const verifier = Keypair.generate();
  const cranker = Keypair.generate();
  const participants = [Keypair.generate(), Keypair.generate(), Keypair.generate()];

  console.log("=== ChainDraw devnet demo campaign ===");
  console.log("Program ID:", PROGRAM_ID.toBase58());
  console.log("Authority (creator):", authority.publicKey.toBase58());
  console.log("Verifier:", verifier.publicKey.toBase58());
  console.log("Cranker (permissionless caller):", cranker.publicKey.toBase58());
  participants.forEach((p, i) => console.log(`Participant ${i}:`, p.publicKey.toBase58()));

  // Fund verifier (pays entry-PDA rent) and cranker (pays crank tx fees).
  // Participants need zero SOL — they only sign, never pay.
  await send(
    [authority],
    [
      SystemProgram.transfer({
        fromPubkey: authority.publicKey,
        toPubkey: verifier.publicKey,
        lamports: 0.05e9,
      }),
      SystemProgram.transfer({
        fromPubkey: authority.publicKey,
        toPubkey: cranker.publicKey,
        lamports: 0.05e9,
      }),
    ],
    "fund verifier + cranker",
  );

  const campaignId = BigInt(Date.now());
  const campaign = campaignPda(authority.publicKey, campaignId);
  const prizeAmount = 0.02e9; // 0.02 SOL total
  const numWinners = 2;
  const targetEntryCount = participants.length; // response-based: closes on the 3rd join

  console.log("\nCampaign PDA:", campaign.toBase58());
  console.log(
    `Prize: ${prizeAmount / 1e9} SOL, ${numWinners} winners, closes at ${targetEntryCount} entries`,
  );
  console.log(`Entries closable ${fmtDuration(closeGracePeriod)} after the draw\n`);

  // --- create_campaign ---
  await send(
    [authority],
    [
      createCampaignIx({
        campaign,
        authority: authority.publicKey,
        campaignId,
        verifier: verifier.publicKey,
        prizeAmount,
        startTime: Math.floor(Date.now() / 1000),
        endingTrigger: encodeResponseCountTrigger(targetEntryCount),
        numWinners,
        closeGracePeriod,
      }),
    ],
    "create_campaign",
  );

  // --- join_campaign x3 ---
  const entries = participants.map((p) => entryPda(campaign, p.publicKey));
  for (let i = 0; i < participants.length; i++) {
    const verificationHash = Buffer.alloc(32, i + 1); // placeholder — M1 doesn't wire real platform verification yet
    await send(
      [verifier, participants[i]],
      [
        joinCampaignIx({
          campaign,
          entry: entries[i],
          verifier: verifier.publicKey,
          participant: participants[i].publicKey,
          verificationHash,
        }),
      ],
      `join_campaign #${i}`,
    );
  }

  // --- request_draw ---
  await send([cranker], [requestDrawIx({ campaign, caller: cranker.publicKey })], "request_draw");

  let state = await fetchCampaign(campaign);
  console.log(`\nCommitted randomness_target_slot = ${state.randomnessTargetSlot}`);

  // --- wait for the committed slot to pass ---
  process.stdout.write("Waiting for target slot to pass");
  for (;;) {
    const slot = BigInt(await conn.getSlot("confirmed"));
    if (slot > state.randomnessTargetSlot) {
      console.log(`\nCurrent slot ${slot} > target ${state.randomnessTargetSlot} — resolving.`);
      break;
    }
    process.stdout.write(".");
    await new Promise((r) => setTimeout(r, 2000));
  }

  // --- resolve_draw ---
  await send([cranker], [resolveDrawIx({ campaign })], "resolve_draw");

  state = await fetchCampaign(campaign);
  console.log(`\nDraw resolved. state=${state.state} winners_drawn=${state.winnersDrawn}`);
  console.log("Winning entry_index values:", state.winnerIndices);
  console.log("Stored randomness:", state.randomness.toString("hex"));
  const recomputed = recomputeWinners(state.randomness, state.entryCount, state.numWinners);
  console.log(
    `Recomputed from the campaign account alone: [${recomputed}] — ` +
      (recomputed.join() === state.winnerIndices.join() ? "matches" : "MISMATCH"),
  );

  // --- claim_prize for each winner ---
  for (const winnerIdx of state.winnerIndices) {
    const winner = participants[winnerIdx];
    const before = await conn.getBalance(winner.publicKey);
    await send(
      [cranker],
      [
        claimPrizeIx({
          campaign,
          entry: entries[winnerIdx],
          participant: winner.publicKey,
          caller: cranker.publicKey,
        }),
      ],
      `claim_prize (entry_index ${winnerIdx}, participant ${winner.publicKey.toBase58()})`,
    );
    const after = await conn.getBalance(winner.publicKey);
    console.log(`  -> paid ${(after - before) / 1e9} SOL to participant ${winnerIdx}`);
  }

  const closableAt = state.completedAt + state.closeGracePeriod;
  console.log("\n=== Summary for independent verification ===");
  console.log("Program ID:", PROGRAM_ID.toBase58());
  console.log("Campaign PDA:", campaign.toBase58());
  console.log("Explorer:", explorerUrl("address", campaign.toBase58()));
  console.log(
    `Check any participant: node scripts/verify-campaign.mjs ${campaign.toBase58()} <wallet>`,
  );
  console.log(
    `Entries closable from ${fmtTime(closableAt)}: node scripts/close-entries.mjs ${campaign.toBase58()}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
