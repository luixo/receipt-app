// We need to have stability over dynamic values in test environments
// oxlint-disable-next-line node/no-process-env -- Migrations also run outside Vite.
export const isTestEnv = () => process.env.VITEST === "true";
