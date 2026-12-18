/** Square-root scaling gives infrequent routes a visible stroke at busy hubs. */
export function routeArcWidth(count: number, maxCount: number) {
  if (maxCount <= 1) return 1.5;
  return (
    1.1 +
    3.1 * Math.sqrt(Math.max(0, Math.min(1, (count - 1) / (maxCount - 1))))
  );
}

/** Repeated strokes have less visual weight at densely connected endpoints. */
export function routeArcAlpha(endpointDegree: number, dark: boolean) {
  return Math.round(
    Math.max(
      dark ? 105 : 85,
      (dark ? 205 : 180) / Math.pow(Math.max(1, endpointDegree), 0.19),
    ),
  );
}
