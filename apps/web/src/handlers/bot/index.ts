import { procedure as addUsage } from "./add-usage";
import { procedure as getAuthorization } from "./get-authorization";
import { procedure as getUsage } from "./get-usage";

export const router = {
	getAuthorization,
	getUsage,
	addUsage,
};
