/** Better Auth's endpoints: sign-up, sign-in, sign-out, sessions, OAuth callbacks (lib/server/auth.ts). */
import { getAuth } from "@/lib/server/auth";

const handler = async (req: Request) => (await getAuth()).handler(req);

export { handler as GET, handler as POST };
