import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./app/routes";
import { SessionProvider } from "./app/session";

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <AppRoutes />
      </SessionProvider>
    </BrowserRouter>
  );
}