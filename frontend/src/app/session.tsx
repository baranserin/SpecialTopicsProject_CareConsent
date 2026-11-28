import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useWallet, type UseWallet } from "../wallet/useWallet";

interface SessionValue {
  wallet: UseWallet;
  /** True when a signed-in session just ended (wallet disconnected, account or network changed). */
  sessionEnded: boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

/** One wallet instance for the whole app, so every page sees the same connection and session. */
export function SessionProvider({ children }: { children: ReactNode }) {
  // The synthetic demo (/demo/...) never reads or listens to the wallet.
  const { pathname } = useLocation();
  const wallet = useWallet(!pathname.startsWith("/demo"));
  const hadSession = useRef(false);
  const [sessionEnded, setSessionEnded] = useState(false);

  // Remember that a session existed, so the sign-in page can explain why the user was sent back.
  useEffect(() => {
    if (wallet.session) {
      hadSession.current = true;
      setSessionEnded(false);
    } else if (hadSession.current) {
      hadSession.current = false;
      setSessionEnded(true);
    }
  }, [wallet.session]);

  return <SessionContext.Provider value={{ wallet, sessionEnded }}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const v = useContext(SessionContext);
  if (!v) throw new Error("useSession must be used inside SessionProvider");
  return v;
}