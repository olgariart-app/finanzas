// Generador del gorro de invierno (0.15.4). Compilar: gcc -O3 -ffast-math -o gorro gorro.c -lm
// Uso: ./gorro 1024 > gorro.pam  (PAM RGBA; luego recortar y pasar a WebP de 168 px de ancho).
// Gorro de Papá Noel renderizado con raymarching de campos de distancia (SDF).
// Terciopelo rojo con brillo de borde, ribete y pompón de pelo con desplazamiento por ruido,
// oclusión ambiental y sombra suave. Salida: PAM RGBA con alfa (sobremuestreado).
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
typedef struct { float x, y, z; } v3;
static v3 V(float x, float y, float z) { v3 r = {x, y, z}; return r; }
static v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static v3 mul(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static float len(v3 a) { return sqrtf(dot(a, a)); }
static v3 nrm(v3 a) { return mul(a, 1.0f / len(a)); }
static float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static float mixf(float a, float b, float t) { return a + (b - a) * t; }
static float smin(float a, float b, float k) { float h = clampf(0.5f + 0.5f * (b - a) / k, 0, 1); return mixf(b, a, h) - k * h * (1 - h); }

// Ruido de valor 3D
static float hash(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffffff) / 16777215.0f; }
static float noise(v3 p) {
  int ix = (int)floorf(p.x), iy = (int)floorf(p.y), iz = (int)floorf(p.z);
  float fx = p.x - ix, fy = p.y - iy, fz = p.z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  float a = mixf(mixf(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx), mixf(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx), fy);
  float b = mixf(mixf(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx), mixf(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx), fy);
  return mixf(a, b, fz);
}
static float fbm(v3 p) { float s = 0, a = 0.5f; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mul(p, 2.07f); a *= 0.5f; } return s; }

// Columna vertebral del cono: sube y se dobla hacia la derecha y hacia abajo.
#define NS 90
static v3 spine[NS]; static float rad[NS];
static void build(void) {
  for (int i = 0; i < NS; i++) {
    float t = i / (float)(NS - 1);
    float x = 1.55f * powf(t, 2.2f);
    float y = 0.05f + 1.75f * t - 0.95f * powf(t, 3.0f);
    float z = -0.10f * t;
    spine[i] = V(x, y, z);
    rad[i] = 0.92f * powf(1 - t, 1.25f) + 0.06f;
  }
}
// Ejes del ribete (inclinado hacia la cámara para ver un poco su parte de arriba)
static const float TILT = -0.22f;
static v3 toBand(v3 p) { float c = cosf(TILT), s = sinf(TILT); return V(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }

static float sdCone(v3 p) {
  float d = 1e9f;
  for (int i = 0; i < NS; i++) { float di = len(sub(p, spine[i])) - rad[i]; d = smin(d, di, 0.06f); }
  // pliegues suaves del terciopelo
  d += 0.012f * sinf(7.0f * p.y + 3.0f * p.x) + 0.01f * (fbm(mul(p, 3.0f)) - 0.5f);
  // el cono termina dentro del ribete: nada por debajo
  v3 q = toBand(p);
  d = fmaxf(d, -(q.y + 0.04f));
  return d;
}
static float sdBand(v3 p, int fuzzy) {
  v3 q = toBand(p);
  float R = 1.02f, r = 0.30f;
  float rx = sqrtf(q.x * q.x + q.z * q.z) - R;
  // un poco ovalado y achatado
  float d = sqrtf(rx * rx + (q.y * 1.15f) * (q.y * 1.15f)) - r;
  if (fuzzy) d -= 0.055f * fbm(mul(p, 6.5f)) + 0.010f * noise(mul(p, 30.0f));
  return d;
}
static v3 pomC(void) { return V(1.55f + 0.06f, 0.05f + 1.75f - 0.95f - 0.18f, -0.10f); }
static float sdPom(v3 p, int fuzzy) {
  float d = len(sub(p, pomC())) - 0.33f;
  if (fuzzy) d -= 0.055f * fbm(mul(p, 6.5f)) + 0.012f * noise(mul(p, 30.0f));
  return d;
}
static float scene(v3 p, int *mat) {
  float a = sdCone(p), b = sdBand(p, 1), c = sdPom(p, 1);
  float d = a; int m = 0;
  if (b < d) { d = b; m = 1; }
  if (c < d) { d = c; m = 2; }
  if (mat) *mat = m;
  return d;
}
static float sceneD(v3 p) { return scene(p, 0); }
static v3 normal(v3 p) {
  float e = 0.004f;
  return nrm(V(sceneD(add(p, V(e, 0, 0))) - sceneD(sub(p, V(e, 0, 0))), sceneD(add(p, V(0, e, 0))) - sceneD(sub(p, V(0, e, 0))), sceneD(add(p, V(0, 0, e))) - sceneD(sub(p, V(0, 0, e)))));
}
static float ao(v3 p, v3 n) { float o = 0, w = 1; for (int i = 1; i <= 5; i++) { float h = 0.04f * i; o += w * (h - sceneD(add(p, mul(n, h)))); w *= 0.6f; } return clampf(1 - 2.2f * o, 0, 1); }
static float shadow(v3 p, v3 l) { float res = 1, t = 0.03f; for (int i = 0; i < 40 && t < 4; i++) { float h = sceneD(add(p, mul(l, t))); if (h < 0.001f) return 0.25f; res = fminf(res, 9 * h / t); t += clampf(h, 0.02f, 0.25f); } return 0.25f + 0.75f * clampf(res, 0, 1); }

int main(int argc, char **argv) {
  int W = argc > 1 ? atoi(argv[1]) : 1024, H = W * 52 / 64;
  build();
  // cámara ortográfica algo inclinada desde arriba
  float x0 = -1.55f, x1 = 2.25f, y1 = 2.05f, y0 = y1 - (x1 - x0) * H / (float)W;
  v3 L = nrm(V(-0.55f, 0.75f, 0.55f)), L2 = nrm(V(0.8f, 0.1f, 0.4f));
  printf("P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, H);
  unsigned char *row = malloc(W * 4);
  for (int j = 0; j < H; j++) {
    for (int i = 0; i < W; i++) {
      v3 ro = V(x0 + (x1 - x0) * (i + 0.5f) / W, y1 - (y1 - y0) * (j + 0.5f) / H, 4.0f), rd = V(0, -0.04f, -1);
      rd = nrm(rd);
      float t = 0; int hit = 0, m = 0; float minD = 1e9f;
      for (int s = 0; s < 220 && t < 9; s++) {
        v3 p = add(ro, mul(rd, t)); float d = scene(p, &m);
        if (d < minD) minD = d;
        if (d < 0.0015f) { hit = 1; break; }
        t += d * 0.7f;
      }
      float r = 0, g = 0, b = 0, a = 0;
      if (hit) {
        v3 p = add(ro, mul(rd, t)), n = normal(p), v = mul(rd, -1);
        float occ = ao(p, n), sh = shadow(add(p, mul(n, 0.01f)), L);
        float ndl = dot(n, L), ndv = clampf(dot(n, v), 0, 1);
        if (m == 0) {
          // terciopelo: difusa envolvente + brillo en bordes (sheen)
          float diff = clampf((ndl + 0.35f) / 1.35f, 0, 1) * sh;
          float sheen = powf(1 - ndv, 2.6f);
          float fill = clampf(dot(n, L2), 0, 1) * 0.25f;
          float base = 0.30f + 0.85f * diff + fill;
          r = (0.62f * base + 0.55f * sheen) * occ; g = (0.03f * base + 0.10f * sheen) * occ; b = (0.06f * base + 0.12f * sheen) * occ;
          float grain = 0.92f + 0.16f * noise(mul(p, 60.0f)); r *= grain; g *= grain; b *= grain;
        } else {
          // pelo blanco: difusa envolvente, fibras y sombras de oclusión marcadas
          float diff = clampf((ndl + 0.55f) / 1.55f, 0, 1) * sh;
          float fib = 0.9f + 0.1f * noise(mul(p, 55.0f));
          float base = (0.58f + 0.52f * diff) * fib * (0.62f + 0.38f * occ);
          r = base * 0.98f; g = base * 0.98f; b = base * 1.0f;
          float rim = powf(1 - ndv, 3.0f) * 0.25f; r += rim; g += rim; b += rim;
        }
        a = 1;
      }
      unsigned char *px = row + i * 4;
      px[0] = (unsigned char)(255 * clampf(powf(r, 1 / 1.15f), 0, 1)); px[1] = (unsigned char)(255 * clampf(powf(g, 1 / 1.15f), 0, 1));
      px[2] = (unsigned char)(255 * clampf(powf(b, 1 / 1.15f), 0, 1)); px[3] = (unsigned char)(255 * a);
    }
    fwrite(row, 1, W * 4, stdout);
  }
  return 0;
}
