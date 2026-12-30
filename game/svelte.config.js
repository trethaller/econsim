import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
const quiet = ["class_directive_deprecated", "const_tag_deprecated"];
export default { preprocess: vitePreprocess(), onwarn: (w, log) => { if (!quiet.includes(w.code)) log(w); } };
