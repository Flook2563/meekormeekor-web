import { notFound } from 'next/navigation';
import type { MiniGameId } from '@meekor/shared';
import { GamePlayShell } from '@/components/games/GamePlayShell';
import { GAMES_CATALOG, getGameMeta } from '@/components/games/gamesCatalog';

export function generateStaticParams() {
  return GAMES_CATALOG.map((g) => ({ gameId: g.id }));
}

export default async function SingleGamePage({
  params
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const meta = getGameMeta(gameId);
  if (!meta) {
    notFound();
  }
  return <GamePlayShell gameId={meta.id as MiniGameId} />;
}
