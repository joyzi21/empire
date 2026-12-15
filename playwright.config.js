module.exports = {
  testMatch: "**/*.spec.js",
  webServer: {
    command: "npm run dev",
    env: { EMPIRE_PORT: "44173" },
    url: "http://127.0.0.1:44173",
  },
  use: {
    baseURL: "http://127.0.0.1:44173",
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
