import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "@/App";
import { EmailImportProvider } from "@/features/email-import/hooks/use-email-import";
import { WorkspaceProvider } from "@/features/workspace/use-workspace";
import { ThemeProvider } from "@/hooks/use-theme";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <EmailImportProvider>
          <WorkspaceProvider>
            <App />
          </WorkspaceProvider>
        </EmailImportProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
