import { randomUUID } from "expo-crypto";

export const getRandomUUID = () => Promise.resolve(randomUUID());
