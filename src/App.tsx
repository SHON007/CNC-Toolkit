import React from "react";
import { ToolkitPanel } from "./components/ToolkitPanel";

export function App(): React.ReactElement {
  return (
    <main className="cnc-toolkit-app">
      <header>
        <h1>CNC-Toolkit</h1>
      </header>
      <ToolkitPanel />
    </main>
  );
}

export default App;
