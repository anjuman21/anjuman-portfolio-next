/**
 * Draws a strip of cards that winds up a helix, with every card bent along the curve.
 * Plain WebGL2, no dependencies. RibbonGallery decides where the strip is; this file only draws it.
 *
 * Angles are in degrees: -90 is the left edge, 0 the back, 90 the right edge, 180 the front.
 */

/** Helix radius is 1; the other lengths are multiples of it. */
const CAMERA = 1.87;
/** Focal length, in half stage widths: the ribbon turns about 8% in from the sides. */
const FOCAL = 1.55;
/** Climb per radian: the strip enters low, crosses the middle at the front and leaves high. */
const CLIMB = 0.54 / Math.PI;
/** Angle each card covers, and the gap after it. */
const CARD_ARC = 23.4;
const GAP_ARC = 0.7;
const CARD_RATIO = 487.742 / 346.994;
/** Corner radius, as a fraction of the card width. */
const CORNER = 0.018;
/** The scene is composed for this stage ratio; wider stages keep its height. */
const STAGE_RATIO = 1.6;
const SEGMENTS = 24;
const MAX_DPR = 2;

const VERTEX = `#version 300 es
in vec2 corner; // x: 0 leading edge to 1 trailing edge, y: -0.5 to 0.5
uniform float lead;
uniform vec2 focal;
out vec2 card;
const float ARC = ${((CARD_ARC * Math.PI) / 180).toFixed(6)};
const float CLIMB = ${CLIMB.toFixed(6)};
void main() {
  float a = lead - corner.x * ARC;
  float s = sin(a), c = cos(a);
  vec3 up = normalize(vec3(-c * CLIMB, 1.0, -s * CLIMB));
  vec3 p = vec3(s, (a - ${Math.PI.toFixed(6)}) * CLIMB, -c) + up * corner.y * ARC / ${CARD_RATIO.toFixed(6)};
  float w = ${CAMERA.toFixed(2)} - p.z;
  const float NEAR = 0.1, FAR = 6.0;
  gl_Position = vec4(p.xy * focal, ((FAR + NEAR) * w - 2.0 * FAR * NEAR) / (FAR - NEAR), w);
  card = corner;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 card;
uniform sampler2D art;
uniform vec2 crop;
uniform vec3 edge;
out vec4 color;
void main() {
  // The strip shows its inside at the back and its outside at the front: keep both readable.
  float u = gl_FrontFacing ? card.x : 1.0 - card.x;
  vec2 size = vec2(0.5, 0.5 / ${CARD_RATIO.toFixed(6)});
  vec2 q = abs(vec2(card.x - 0.5, card.y / ${CARD_RATIO.toFixed(6)})) - size + ${CORNER};
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${CORNER};
  float alpha = clamp(0.5 - d / fwidth(d), 0.0, 1.0);
  if (alpha <= 0.0) discard;
  vec3 rgb = texture(art, (vec2(u, 0.5 - card.y) - 0.5) * crop + 0.5).rgb;
  // Hairline outline, so white artwork keeps its shape on a light page.
  rgb = mix(edge, rgb, clamp(-d / fwidth(d) - 1.0, 0.0, 1.0));
  color = vec4(rgb * alpha, alpha);
}`;

export type RibbonRenderer = {
  /** Total angle the strip covers, first card to last. */
  span: number;
  /** Draws the strip with its leading edge at this angle. */
  draw: (leadDegrees: number) => void;
  /** Matches the drawing buffer to the canvas size, and the card outline to its CSS color. */
  resize: () => void;
  /** Hands over the artwork of one card. Cards without artwork are skipped. */
  setArt: (index: number, image: HTMLImageElement) => void;
  dispose: () => void;
};

/** Returns null when WebGL2 is unavailable; the scene then plays without the ribbon. */
export function createRibbonRenderer(canvas: HTMLCanvasElement, count: number): RibbonRenderer | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

  const vertices = new Float32Array(
    Array.from({ length: SEGMENTS + 1 }, (_, i) => [i / SEGMENTS, 0.5, i / SEGMENTS, -0.5]).flat()
  );
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  gl.useProgram(program);
  const uLead = gl.getUniformLocation(program, "lead");
  const uFocal = gl.getUniformLocation(program, "focal");
  const uCrop = gl.getUniformLocation(program, "crop");
  const uEdge = gl.getUniformLocation(program, "edge");
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const anisotropy = gl.getExtension("EXT_texture_filter_anisotropic");
  const art: ({ texture: WebGLTexture; crop: [number, number] } | undefined)[] = new Array(count).fill(undefined);
  const step = CARD_ARC + GAP_ARC;
  const toRadians = Math.PI / 180;

  return {
    span: count * step,
    draw(leadDegrees) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // Furthest cards first, so the soft edges of nearer cards blend over them.
      art
        .map((card, i) => ({ card, lead: (leadDegrees - i * step) * toRadians }))
        .sort((a, b) => Math.cos(b.lead) - Math.cos(a.lead))
        .forEach(({ card, lead }) => {
          if (!card) return;
          gl.bindTexture(gl.TEXTURE_2D, card.texture);
          gl.uniform1f(uLead, lead);
          gl.uniform2f(uCrop, ...card.crop);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
        });
    },
    resize() {
      const { clientWidth, clientHeight } = canvas;
      if (!clientWidth || !clientHeight) return;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.round(clientWidth * dpr);
      canvas.height = Math.round(clientHeight * dpr);
      const [r = 0, g = 0, b = 0] = getComputedStyle(canvas).color.match(/[\d.]+/g)?.map(Number) ?? [];
      gl.uniform3f(uEdge, r / 255, g / 255, b / 255);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const x = FOCAL * Math.min(1, (clientHeight * STAGE_RATIO) / clientWidth);
      gl.uniform2f(uFocal, x, (x * clientWidth) / clientHeight);
    },
    setArt(index, image) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisotropy) gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      // Same as object-fit: cover.
      const ratio = image.naturalWidth / image.naturalHeight;
      art[index] = { texture, crop: ratio > CARD_RATIO ? [CARD_RATIO / ratio, 1] : [1, ratio / CARD_RATIO] };
    },
    dispose() {
      art.forEach((card) => card && gl.deleteTexture(card.texture));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
