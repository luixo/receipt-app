import { Image } from "bun";

export const MAX_ATTACHMENT_BYTES = 10_000_000;
const IMAGE_OPTIMIZATION_THRESHOLD_BYTES = 2_000_000;

export const readAttachment = async (response: Response) => {
	if (!response.body) {
		return;
	}
	if (Number(response.headers.get("content-length")) > MAX_ATTACHMENT_BYTES) {
		await response.body.cancel();
		return;
	}
	const chunks: Uint8Array[] = [];
	let size = 0;
	// Telegram metadata and Content-Length may be missing or inaccurate.
	for await (const chunk of response.body) {
		size += chunk.byteLength;
		if (size > MAX_ATTACHMENT_BYTES) {
			return;
		}
		chunks.push(chunk);
	}
	return size ? Buffer.concat(chunks, size) : undefined;
};

export const prepareImage = async (bytes: Buffer) => {
	try {
		const image = new Image(bytes, { maxPixels: 25_000_000 });
		const { format } = await image.metadata();
		if (format !== "jpeg" && format !== "png" && format !== "webp") {
			return;
		}
		if (bytes.length > IMAGE_OPTIMIZATION_THRESHOLD_BYTES) {
			const optimized = await image
				.resize(2560, 2560, { fit: "inside", withoutEnlargement: true })
				.webp({ quality: 90 })
				.buffer();
			if (optimized.length < bytes.length) {
				return { mimeType: "image/webp", bytes: optimized };
			}
		}
		return { mimeType: `image/${format}`, bytes };
	} catch {
		// Invalid or over-budget images use the unsupported attachment response.
	}
};
