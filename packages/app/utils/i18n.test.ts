import { createInstance } from "i18next";
import { expect, test } from "vitest";

import { createI18nContext, getValidatorMessageFactory } from "~app/utils/i18n";
import {
	emailSchema,
	moneyInputSchema,
	passwordSchema,
	peerNameSchema,
	priceInputSchema,
	priceSchema,
} from "~app/utils/validation";
import enDefault from "~web/public/locales/en/default.json" with { type: "json" };
import ruDefault from "~web/public/locales/ru/default.json" with { type: "json" };

test.describe("Zod validation", () => {
	test.describe("translates", async () => {
		const {
			_instance: instance,
			initialize,
			loadResources,
		} = createI18nContext();
		await initialize("en");
		await loadResources({
			language: "en",
			data: { en: { default: enDefault }, ru: { default: ruDefault } },
		});
		const validatorMessageEn = getValidatorMessageFactory(instance, "en");
		const validatorMessageRu = getValidatorMessageFactory(instance, "ru");

		test("regular translation", () => {
			expect(
				priceSchema.safeParse(0n, { error: validatorMessageEn }).error
					?.issues[0]?.message,
			).toBe("Price should be non-zero");
		});

		test("with parameter", () => {
			expect(
				passwordSchema.safeParse("x", { error: validatorMessageEn }).error
					?.issues[0]?.message,
			).toBe("Minimal length for password is 6");
		});

		test("with target", () => {
			expect(
				peerNameSchema.safeParse("", { error: validatorMessageEn }).error
					?.issues[0]?.message,
			).toBe("Minimal length for peer name is 1");
		});

		test("non-base language", () => {
			expect(
				priceInputSchema.safeParse(0.001, { error: validatorMessageRu }).error
					?.issues[0]?.message,
			).toBe("Цена: не более 2 знаков после запятой");
		});

		test("localized money input", () => {
			expect(
				moneyInputSchema("price").safeParse("0.001", {
					error: validatorMessageRu,
				}).error?.issues[0]?.message,
			).toBe("Цена: введите корректную сумму, не более 2 знаков после запятой");
		});
	});

	test.describe("fallbacks", () => {
		test("falls back to english in case english is found", async () => {
			const i18n = createInstance();
			await i18n.init({
				lng: "en",
				resources: { en: { default: enDefault } },
				defaultNS: "default",
			});
			const validatorMessageRu = getValidatorMessageFactory(i18n, "ru");
			expect(
				emailSchema.safeParse("not-an-email", { error: validatorMessageRu })
					.error?.issues[0]?.message,
			).toBe("Invalid email address");
		});

		test("falls back to default in case no resource is found", async () => {
			const i18n = createInstance();
			await i18n.init({
				lng: "en",
				defaultNS: "default",
			});
			const validatorMessageRu = getValidatorMessageFactory(i18n, "ru");
			expect(
				emailSchema.safeParse("not-an-email", { error: validatorMessageRu })
					.error?.issues[0]?.message,
			).toBe("Invalid input");
		});
	});
});
