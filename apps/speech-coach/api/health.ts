// Vercel entry for /api/health. Logic lives in server/health.ts (Web-standard Request/Response).
import handler from '../server/health';

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
