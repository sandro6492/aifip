import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/auth';
import { GAMES } from '../src/lib/constants';
import { generateServerSeed, hashServerSeed, generateClientSeed } from '../src/lib/provably-fair';
import { nanoid } from 'nanoid';
import type { Rarity } from '../src/generated/prisma/enums';

/**
 * Seeds *catalogue* data only — games, cases, items, achievements, missions and a
 * single admin account. No fake users, bets, or leaderboard padding is ever created:
 * statistics must reflect real player activity.
 */

const ITEMS: { name: string; rarity: Rarity; value: bigint }[] = [
  { name: 'Rusty Bolt', rarity: 'COMMON', value: 150n },
  { name: 'Cracked Chip', rarity: 'COMMON', value: 250n },
  { name: 'Copper Coil', rarity: 'COMMON', value: 400n },
  { name: 'Neon Sticker', rarity: 'UNCOMMON', value: 800n },
  { name: 'Circuit Blade', rarity: 'UNCOMMON', value: 1400n },
  { name: 'Plasma Cell', rarity: 'RARE', value: 3000n },
  { name: 'Quantum Core', rarity: 'RARE', value: 5200n },
  { name: 'Void Prism', rarity: 'EPIC', value: 12000n },
  { name: 'Hyperdrive Shard', rarity: 'EPIC', value: 18000n },
  { name: 'Solar Crown', rarity: 'LEGENDARY', value: 45000n },
  { name: 'Eclipse Relic', rarity: 'LEGENDARY', value: 70000n },
  { name: 'Singularity', rarity: 'MYTHIC', value: 250000n },
];

const CASES = [
  { name: 'Starter Crate', slug: 'starter', price: 2500n },
  { name: 'Neon Vault', slug: 'neon-vault', price: 10000n },
  { name: 'Quantum Case', slug: 'quantum', price: 50000n },
];

/** Drop weights per rarity, scaled by case tier so pricier cases skew rarer. */
const WEIGHTS: Record<Rarity, number[]> = {
  COMMON: [700, 380, 150],
  UNCOMMON: [220, 300, 240],
  RARE: [65, 210, 300],
  EPIC: [13, 85, 200],
  LEGENDARY: [2, 24, 95],
  MYTHIC: [1, 4, 22],
};

const ACHIEVEMENTS = [
  { key: 'first_bet', name: 'First Steps', description: 'Place your very first bet', icon: 'sparkles', xpReward: 100 },
  { key: 'first_win', name: 'Beginner’s Luck', description: 'Win your first bet', icon: 'trophy', xpReward: 150 },
  { key: 'high_roller', name: 'High Roller', description: 'Wager 100,000 coins in total', icon: 'crown', xpReward: 500 },
  { key: 'whale', name: 'Whale', description: 'Wager 1,000,000 coins in total', icon: 'gem', xpReward: 2000 },
  { key: 'big_win', name: 'Jackpot', description: 'Win 50,000 coins on a single bet', icon: 'zap', xpReward: 750 },
  { key: 'streak_7', name: 'Devoted', description: 'Claim a 7-day daily reward streak', icon: 'flame', xpReward: 600 },
  { key: 'case_opener', name: 'Collector', description: 'Open 25 cases', icon: 'package', xpReward: 400 },
  { key: 'all_games', name: 'Completionist', description: 'Play every game at least once', icon: 'grid', xpReward: 1000 },
  { key: 'level_10', name: 'Veteran', description: 'Reach level 10', icon: 'star', xpReward: 800 },
  { key: 'lucky_multi', name: 'Against All Odds', description: 'Hit a 50x or higher multiplier', icon: 'rocket', xpReward: 1200 },
];

const MISSIONS = [
  { key: 'daily_bets_10', name: 'Warm Up', description: 'Place 10 bets today', period: 'DAILY', target: 10, reward: 1500n },
  { key: 'daily_wager_25k', name: 'Roller', description: 'Wager 25,000 coins today', period: 'DAILY', target: 25000, reward: 3000n },
  { key: 'daily_win_5', name: 'Winning Mood', description: 'Win 5 bets today', period: 'DAILY', target: 5, reward: 2500n },
  { key: 'weekly_bets_150', name: 'Grinder', description: 'Place 150 bets this week', period: 'WEEKLY', target: 150, reward: 15000n },
  { key: 'weekly_wager_500k', name: 'Big League', description: 'Wager 500,000 coins this week', period: 'WEEKLY', target: 500000, reward: 30000n },
  { key: 'weekly_games_5', name: 'Explorer', description: 'Play 5 different games this week', period: 'WEEKLY', target: 5, reward: 10000n },
];

async function main() {
  console.log('Seeding catalogue data…');

  // Games
  for (const game of GAMES) {
    await prisma.game.upsert({
      where: { key: game.key },
      create: {
        key: game.key,
        name: game.name,
        slug: game.slug,
        houseEdge: game.houseEdge,
        minBet: 100n,
        maxBet: 5_000_000n,
      },
      update: { name: game.name, slug: game.slug, houseEdge: game.houseEdge },
    });
  }
  console.log(`  ✓ ${GAMES.length} games`);

  // Items
  const items = [];
  for (const item of ITEMS) {
    const existing = await prisma.item.findFirst({ where: { name: item.name } });
    items.push(
      existing
        ? await prisma.item.update({ where: { id: existing.id }, data: item })
        : await prisma.item.create({ data: item }),
    );
  }
  console.log(`  ✓ ${items.length} items`);

  // Cases with rarity-weighted drop tables
  for (const [tier, caseData] of CASES.entries()) {
    const crate = await prisma.case.upsert({
      where: { slug: caseData.slug },
      create: caseData,
      update: { name: caseData.name, price: caseData.price },
    });
    for (const item of items) {
      const weight = WEIGHTS[item.rarity][tier];
      await prisma.caseItem.upsert({
        where: { caseId_itemId: { caseId: crate.id, itemId: item.id } },
        create: { caseId: crate.id, itemId: item.id, weight },
        update: { weight },
      });
    }
  }
  console.log(`  ✓ ${CASES.length} cases`);

  for (const achievement of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { key: achievement.key },
      create: achievement,
      update: achievement,
    });
  }
  console.log(`  ✓ ${ACHIEVEMENTS.length} achievements`);

  for (const mission of MISSIONS) {
    await prisma.mission.upsert({
      where: { key: mission.key },
      create: mission,
      update: mission,
    });
  }
  console.log(`  ✓ ${MISSIONS.length} missions`);

  // Platform settings — crypto payout addresses are filled in by the owner via the admin panel.
  const settings: [string, string][] = [
    ['deposit_address_BTC', ''],
    ['deposit_address_ETH', ''],
    ['deposit_address_USDT', ''],
    ['deposit_address_USDC', ''],
    ['deposit_address_LTC', ''],
    ['deposit_address_SOL', ''],
    ['maintenance', 'false'],
  ];
  for (const [key, value] of settings) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
  console.log('  ✓ settings');

  // One admin account so the panel is reachable on a fresh install.
  const adminEmail = process.env.ADMIN_EMAIL ?? 'admin@aifip.local';
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin1234';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const serverSeed = generateServerSeed();
    await prisma.user.create({
      data: {
        email: adminEmail,
        username: 'admin',
        passwordHash: await hashPassword(adminPassword),
        role: 'ADMIN',
        emailVerified: new Date(),
        referralCode: nanoid(8),
        balance: { create: { coins: 0n } },
        seeds: {
          create: {
            serverSeed,
            serverSeedHash: hashServerSeed(serverSeed),
            clientSeed: generateClientSeed(),
          },
        },
      },
    });
    console.log(`  ✓ admin account: ${adminEmail} / ${adminPassword}`);
  } else {
    console.log('  ✓ admin account already exists');
  }

  console.log('Done. No fake users or bets were created — leaderboards start empty by design.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => process.exit(0));
