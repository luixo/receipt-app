import { describe, expect, vi } from "vitest";

import { test } from "~tests/backend/utils/test";

import { exportReceipts } from "./export-receipts";

describe("receipt export in the browser", () => {
	test("rejects failed downloads and non-ZIP responses", async () => {
		vi.stubGlobal(
			"fetch",
			vi
				.fn()
				.mockResolvedValueOnce(new Response(null, { status: 401 }))
				.mockResolvedValueOnce(new Response("unexpected HTML")),
		);
		try {
			await expect(exportReceipts()).rejects.toThrow(
				"Receipt download failed.",
			);
			await expect(exportReceipts()).rejects.toThrow(
				"Receipt download failed.",
			);
		} finally {
			vi.unstubAllGlobals();
		}
	});

	test("releases the download URL after the browser starts saving", async () => {
		const link = { href: "", download: "", click: vi.fn<() => void>() };
		vi.stubGlobal("document", { createElement: () => link });
		vi.stubGlobal("fetch", () =>
			Promise.resolve(
				new Response("zip", {
					headers: { "Content-Type": "application/zip" },
				}),
			),
		);
		vi.useFakeTimers({ toFake: ["setTimeout"] });
		const revoke = vi.spyOn(URL, "revokeObjectURL");
		try {
			await exportReceipts();
			expect(link.click).toHaveBeenCalledTimes(1);
			expect(link.download).toBe("receipts.zip");
			expect(revoke).not.toHaveBeenCalled();
			vi.runAllTimers();
			expect(revoke).toHaveBeenCalledWith(link.href);
		} finally {
			revoke.mockRestore();
			vi.useRealTimers();
			vi.unstubAllGlobals();
		}
	});
});
