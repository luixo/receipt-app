export type RightJoinProps<L, R> = Omit<L, keyof R> & R;
