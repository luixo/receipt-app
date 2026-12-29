// Sentry 11 enables collection by default, including request bodies.
export const dataCollection = {
	urlQueryParams: false,
	userInfo: false,
	cookies: false,
	httpHeaders: false,
	httpBodies: [],
	stackFrameVariables: false,
	databaseQueryData: false,
	genAI: { inputs: false, outputs: false },
};

const IGNORED: ((url: URL) => boolean)[] = [
	// Exchange Rate API has the key in the report
	(url) => url.hostname === "v6.exchangerate-api.com",
	// Presigned S3 upload URL
	(url) => url.searchParams.has("X-Amz-Signature"),
];

// Exclude the entire request: both breadcrumbs and spans can contain the URL.
export const ignoreOutgoingRequests = (url: string) => {
	const parsed = URL.parse(url);
	return !parsed || IGNORED.some((fn) => fn(parsed));
};
