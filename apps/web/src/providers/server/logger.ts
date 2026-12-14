import { getServerLogger } from "~utils/server/logger";

export type Bindings = Record<string, unknown>;
export type Level = "trace" | "debug" | "info" | "warn" | "error" | "fatal";
type LogMethod = (message: string, properties?: Bindings) => void;

export type Logger = Record<Level, LogMethod> & {
	with: (properties: Bindings) => Logger;
};

export const baseLogger: Logger = getServerLogger("web");
