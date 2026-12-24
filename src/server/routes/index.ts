import { route } from '../http';
import { db } from '../db';
import members from './members';
import social from './social';
import programs from './programs';

export const routes = [
  route('GET', '/health', 'public', 'Liveness and database check', {
    run: async () => {
      try { await db.$queryRaw`SELECT 1`; return { status: 'ok' }; }
      catch { return Response.json({ status: 'unavailable' }, { status: 503 }); }
    },
  }),
  ...members, ...social, ...programs,
];
