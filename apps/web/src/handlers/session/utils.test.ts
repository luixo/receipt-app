import type { SessionId } from "~db/ids";
import { createContext } from "~tests/backend/utils/context";
import type { TestContext } from "~tests/backend/utils/test";
import { authProcedure, t } from "~web/handlers/trpc";

const createCaller = t.createCallerFactory(
	t.router({ check: authProcedure.query(() => true) }),
);

export const getSessionCheck =
	(
		ctx: TestContext,
		sessionId: SessionId,
		headers: Record<string, string> = {},
	) =>
	() =>
		createCaller(
			createContext(ctx, {
				reqHeaders: { cookie: `authToken=${sessionId}`, ...headers },
			}),
		).check();
