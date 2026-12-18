import { LayerExtension } from '@deck.gl/core';

/** Adds a small screen-space bow when a projected great circle looks flat. */
export class RouteArcDisplayExtension extends LayerExtension {
  static extensionName = 'RouteArcDisplayExtension';

  getShaders() {
    return {
      inject: {
        'vs:#main-end': /* glsl */ `
          // Skip meridian splits, which need two independent clip-space paths.
          if (abs(instanceSourcePositions.x - instanceTargetPositions.x) < 180.0) {
            vec4 startClip = project_position_to_clipspace(
              instanceSourcePositions, instanceSourcePositions64Low, vec3(0.0));
            vec4 endClip = project_position_to_clipspace(
              instanceTargetPositions, instanceTargetPositions64Low, vec3(0.0));
            vec3 midpoint = interpolateGreatCircle(
              instanceSourcePositions, instanceTargetPositions, source, target,
              getAngularDist(instanceSourcePositions.xy, instanceTargetPositions.xy), 0.5);
            vec4 midClip = project_position_to_clipspace(midpoint, vec3(0.0), vec3(0.0));

            if (min(min(startClip.w, endClip.w), midClip.w) > 0.0) {
              vec2 halfViewport = project.viewportSize * 0.5;
              vec2 start = startClip.xy / startClip.w * halfViewport;
              vec2 end = endClip.xy / endClip.w * halfViewport;
              vec2 delta = end - start;
              float span = length(delta);
              if (span > 1.0) {
                vec2 normal = vec2(-delta.y, delta.x) / span;
                vec2 worldStart = project_mercator_(instanceSourcePositions.xy);
                vec2 worldEnd = project_mercator_(instanceTargetPositions.xy);
                vec2 worldDelta = worldEnd - worldStart;
                // Choose the side geographically so zoom and route direction cannot flip it.
                float north = (worldDelta.x < 0.0 || (worldDelta.x == 0.0 && worldDelta.y > 0.0)) ? -1.0 : 1.0;
                vec2 worldNormal = normalize(vec2(-worldDelta.y, worldDelta.x)) * north;
                float naturalSide = dot(project_mercator_(midpoint.xy) - mix(worldStart, worldEnd, 0.5), worldNormal);
                float side = naturalSide < -length(worldDelta) * 0.0005 ? -north : north;
                float natural = dot(midClip.xy / midClip.w * halfViewport - mix(start, end, 0.5), normal);
                float pixelRatio = project.devicePixelRatio;
                float extra = max(0.0, min(18.0 * pixelRatio, span * 0.14) - abs(natural));
                float bow = 4.0 * segmentRatio * (1.0 - segmentRatio);
                gl_Position.xy += normal * side * extra * bow / halfViewport * gl_Position.w;
              }
            }
          }
          // Taper opacity near terminals where the strokes converge on the marker.
          float distanceFromEndpoint = min(segmentRatio, 1.0 - segmentRatio);
          vColor.a *= mix(0.35, 1.0, smoothstep(0.0, 0.16, distanceFromEndpoint));
        `,
      },
    };
  }
}
