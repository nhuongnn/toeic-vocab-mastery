import type { DevItem, DevSession } from '@/types/dev-english';
import { getDevItem } from './items';
import { week3Sessions } from './week3';

export { devItems, getDevItem } from './items';
export { mistakeTopics } from './mistakes';

export const devSessions: DevSession[] = [...week3Sessions];

export function getDevSession(id: string): DevSession | undefined {
  return devSessions.find((session) => session.id === id);
}

/** Phrases worth using in this session's chat: its own, or the whole week's when it adds none. */
export function getChatItems(session: DevSession): DevItem[] {
  const ids = session.itemIds.length
    ? session.itemIds
    : devSessions.filter((other) => other.week === session.week).flatMap((other) => other.itemIds);
  return ids.map(getDevItem).filter((item): item is DevItem => item !== undefined);
}
