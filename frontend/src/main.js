import { initApp } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Failed to locate root container.");
}

initApp(container);
