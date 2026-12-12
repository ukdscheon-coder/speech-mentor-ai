// Vercel entry for /api/transcribe. Logic lives in server/transcribe.ts (Web-standard Request/Response).
import handler from '../server/transcribe';

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
