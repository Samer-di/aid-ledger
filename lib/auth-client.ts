import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "./auth";

/*
 * Browser-side auth client. `inferAdditionalFields` makes the server's extra
 * user fields (`role`, `active`) visible and typed on the client, e.g.
 * `session.user.role`. Only a type is imported from ./auth, so no server code
 * reaches the browser bundle.
 */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});
