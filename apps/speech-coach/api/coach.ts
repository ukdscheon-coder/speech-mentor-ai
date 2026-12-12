// Vercel entry for /api/coach. Logic lives in server/coach.ts (Web-standard Request/Response).
import handler from '../server/coach';

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
