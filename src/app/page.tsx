import { Hero } from '@/components/home/hero';
import { StatsCards } from '@/components/home/stats-cards';
import { LiveFeed } from '@/components/home/live-feed';
import { DailyRewards } from '@/components/home/daily-rewards';
import { GameGrid, Features } from '@/components/home/features';
import { FAQ } from '@/components/home/faq';

export default function HomePage() {
  return (
    <>
      <Hero />
      <StatsCards />
      <GameGrid />
      <LiveFeed />
      <DailyRewards />
      <Features />
      <FAQ />
    </>
  );
}
