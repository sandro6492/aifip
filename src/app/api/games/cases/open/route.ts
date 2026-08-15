import { handler, ok, fail } from '@/lib/api';
import { caseOpenSchema } from '@/lib/validation';
import { gameGuard } from '@/lib/games/guard';
import { placeBet, settleBet } from '@/lib/games/service';
import { rollCaseItem } from '@/lib/games/engines';
import { prisma } from '@/lib/prisma';

/**
 * Open a case. The winning item is rolled server-side from the stored drop weights,
 * added to the user's inventory, and its coin value credited as the payout.
 */
export const POST = handler(async (req: Request) => {
  const { error, user } = await gameGuard(req);
  if (error) return error;

  const { caseId } = caseOpenSchema.parse(await req.json());
  const crate = await prisma.case.findUnique({
    where: { id: caseId },
    include: { items: { include: { item: true } } },
  });
  if (!crate?.enabled) return fail('Case not found', 404);

  const { bet, seeds } = await placeBet({
    userId: user!.id,
    gameKey: 'CASES',
    wager: crate.price,
    result: { caseId, caseName: crate.name },
  });

  const won = rollCaseItem(crate.items, seeds);
  const payout = won.item.value;

  await prisma.inventoryItem.create({
    data: { userId: user!.id, itemId: won.item.id },
  });

  const settled = await settleBet({
    betId: bet.id,
    userId: user!.id,
    payout,
    multiplier: Number(payout) / Number(crate.price),
    status: payout > crate.price ? 'WON' : 'LOST',
    result: {
      caseId,
      caseName: crate.name,
      item: {
        id: won.item.id,
        name: won.item.name,
        rarity: won.item.rarity,
        value: won.item.value.toString(),
      },
    },
  });

  return ok({
    betId: bet.id,
    item: {
      id: won.item.id,
      name: won.item.name,
      rarity: won.item.rarity,
      value: won.item.value,
    },
    // Full drop table so the client can render a believable spinning reel.
    pool: crate.items.map((i) => ({
      id: i.item.id,
      name: i.item.name,
      rarity: i.item.rarity,
      value: i.item.value,
    })),
    payout,
    profit: settled.bet.profit,
    balance: settled.balance,
    serverSeedHash: seeds.serverSeedHash,
    nonce: seeds.nonce,
  });
});
