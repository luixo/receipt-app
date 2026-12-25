import type { TRPCError } from "~app/trpc";

export const AUTH_COOKIE = "authToken";

export const isPasswordResetRequired = (error: TRPCError) =>
	error.data?.code === "PRECONDITION_FAILED";
