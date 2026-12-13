import { doNothing } from "remeda";

// oxlint-disable no-restricted-globals
export const getTelegramApp = () => {
	if (typeof window === "undefined") {
		return;
	}
	if ("Telegram" in window) {
		return window.Telegram.WebApp;
	}
};

export const subscribeTelegramApp = (notify: () => void) => {
	if (typeof document === "undefined" || getTelegramApp()) {
		return doNothing();
	}
	// The route's SDK script can load after the screen has mounted.
	const onLoad = () => {
		if (getTelegramApp()) {
			document.removeEventListener("load", onLoad, true);
			notify();
		}
	};
	document.addEventListener("load", onLoad, true);
	return () => document.removeEventListener("load", onLoad, true);
};
// oxlint-enable no-restricted-globals
