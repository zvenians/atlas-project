import { createApp } from "vue";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import App from "./App.vue";
import { boot, fail } from "./store";
await boot();
const app = createApp(App);
app.config.errorHandler = fail;
app.mount("#app");
