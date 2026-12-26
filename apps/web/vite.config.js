import tailwindcss from "@tailwindcss/vite";

// Only standalone Vite needs a proxy. Vercel routes /api before reaching web.
export default {
  plugins: [tailwindcss()],
  server: {
    proxy: process.env.VERCEL ? undefined : {
      "/api": process.env.LOCAL_API_ORIGIN || "http://127.0.0.1:8100",
    },
  },
};
