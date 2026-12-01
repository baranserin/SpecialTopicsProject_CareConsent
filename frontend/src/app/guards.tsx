import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Role } from "../wallet/wallet";
import { roleHome } from "./roleRoutes";
import { useSession } from "./session";

export { landingAfterSignIn, roleHome } from "./roleRoutes";

/** The page needs a signed-in wallet session of this role; anyone else is sent where they belong. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { wallet } = useSession();
  const location = useLocation();
  if (!wallet.session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (wallet.session.role !== role) return <Navigate to={roleHome(wallet.session.role)} replace />;
  return <>{children}</>;
}
