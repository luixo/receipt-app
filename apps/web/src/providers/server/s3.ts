import type { UnauthorizedContext } from "~web/handlers/context";
import { env } from "~web/utils/env";

export type S3Options = {
	mock?: S3Client;
};

type S3Client = {
	putObject: (key: string, object: Buffer<ArrayBuffer>) => Promise<void>;
};

let s3Client: S3Client | undefined = undefined;

export const getS3Client = (ctx: UnauthorizedContext): S3Client => {
	if (ctx.s3Options.mock) {
		return ctx.s3Options.mock;
	}
	if (s3Client) {
		return s3Client;
	}
	const { S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_KEY } =
		env;

	const client = new globalThis.Bun.S3Client({
		bucket: S3_BUCKET,
		endpoint: S3_ENDPOINT,
		region: S3_REGION,
		accessKeyId: S3_ACCESS_KEY_ID,
		secretAccessKey: S3_SECRET_KEY,
	});
	s3Client = {
		putObject: async (key, object) => {
			// TODO: migrate to native when https://github.com/oven-sh/bun/issues/50149 is fixed
			const url = client.presign(key, { method: "PUT", expiresIn: 60 });
			const response = await fetch(url, {
				method: "PUT",
				body: object,
				headers: { "Cache-Control": "max-age=86400" },
				redirect: "error",
			});
			if (!response.ok) {
				throw new Error(`Avatar upload failed with HTTP ${response.status}.`);
			}
		},
	};
	return s3Client;
};
