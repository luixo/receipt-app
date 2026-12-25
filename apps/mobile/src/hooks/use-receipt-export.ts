import { Directory } from "expo-file-system";
import { fetch } from "expo/fetch";

import { useBaseUrl } from "./use-base-url";

export const useReceiptExport = () => {
	const baseUrl = useBaseUrl();
	return async () => {
		const directory = await Directory.pickDirectoryAsync().catch(
			(error: unknown) => {
				if (
					error instanceof Error &&
					"code" in error &&
					(error.code === "ERR_PICKER_CANCELLED" ||
						error.code === "ERR_FILE_PICKING_CANCELLED")
				) {
					return;
				}
				throw error;
			},
		);
		if (!directory) {
			return;
		}
		const response = await fetch(`${baseUrl}/api/receipt-export`);
		if (
			!response.ok ||
			!response.body ||
			response.headers.get("content-type") !== "application/zip"
		) {
			throw new Error("Receipt download failed.");
		}
		const name = `receipts-${Temporal.Now.instant().epochMilliseconds}.zip`;
		const file = directory.createFile(name, "application/zip");
		await response.body.pipeTo(file.writableStream());
	};
};
