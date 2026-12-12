// oxlint-disable no-restricted-globals
export const getTelegramApp = () => {
	if (typeof window === "undefined") {
		return;
	}
	if ("Telegram" in window) {
		return window.Telegram.WebApp;
	}
};
// oxlint-enable no-restricted-globals
