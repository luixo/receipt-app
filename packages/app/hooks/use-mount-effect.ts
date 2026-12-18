import React from "react";

export const useMountEffect = (callback: React.EffectCallback) => {
	const onMount = React.useEffectEvent(callback);
	React.useEffect(() => onMount(), []);
};
