export const exportReceipts = async () => {
	const response = await fetch("/api/receipt-export");
	if (
		!response.ok ||
		response.headers.get("content-type") !== "application/zip"
	) {
		throw new Error("Receipt download failed.");
	}
	const url = URL.createObjectURL(await response.blob());
	try {
		const link = document.createElement("a");
		link.href = url;
		link.download = "receipts.zip";
		link.click();
	} finally {
		// Let the browser start the download before releasing the blob.
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
};
