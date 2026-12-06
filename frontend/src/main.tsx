import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { purgeLegacyGrantMemory } from "./chain/grantMemory";
import "@fontsource-variable/inter";
import "./styles.css";
import "./shell.css";
import "./login.css";
import "./overview.css";
import "./workspace.css";
import "./theme.css";

// Record titles were once kept in localStorage; remove any left behind before anything renders.
purgeLegacyGrantMemory();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
