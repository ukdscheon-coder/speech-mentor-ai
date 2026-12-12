// Vercel entry for /api/turn. Logic lives in server/turn.ts (Web-standard Request/Response).
import handler from '../server/turn';

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
