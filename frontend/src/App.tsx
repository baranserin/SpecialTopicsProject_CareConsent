import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./app/routes";
import { SessionProvider } from "./app/session";

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SessionProvider>
        <AppRoutes />
      </SessionProvider>
    </BrowserRouter>
  );
}