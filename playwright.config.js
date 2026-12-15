module.exports = {
  testMatch: "**/*.spec.js",
  webServer: { command: "npm run dev", url: "http://127.0.0.1:4173" },
  use: {
    baseURL: "http://127.0.0.1:4173",
    channel: process.env.EMPIRE_CHANNEL,
  },
  projects: [
    { name: "desktop" },
    {
      name: "mobile",
      use: {
        viewport: { width: 360, height: 740 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
};
