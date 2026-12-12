// Vercel entry for /api/materials. Logic lives in server/materials.ts (Web-standard Request/Response).
import handler from '../server/materials';

export const GET = handler;
export const POST = handler;
export const OPTIONS = handler;
