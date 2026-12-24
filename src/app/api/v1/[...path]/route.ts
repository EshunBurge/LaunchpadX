import { dispatch } from '@/server/http';
import { routes } from '@/server/routes';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
const handle = async (req: Request, { params }: { params: Promise<{ path: string[] }> }) => dispatch(routes, req, (await params).path);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
