// Generador de los adornos de temporada (0.16): renders 3D propios hechos con un pequeño trazador
// de rayos sobre campos de distancia. Compilar: gcc -O3 -ffast-math -o adornos adornos.c -lm
// Uso: ./adornos <gorro|sandia|mariquita|calabaza|corazon|confeti|rama_primavera|rama_otono|rama_rosas|…> 600 > x.pam
// La salida es PAM RGBA; después se recorta, se reduce (150 px; ramas 380 px) y se guarda en WebP (src/assets/deco).
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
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
static v3 mix3(v3 a, v3 b, float t) { return add(a, mul(sub(b, a), t)); }
static float smin(float a, float b, float k) { float h = clampf(0.5f + 0.5f * (b - a) / k, 0, 1); return mixf(b, a, h) - k * h * (1 - h); }
static v3 rotX(v3 p, float a) { float c = cosf(a), s = sinf(a); return V(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
static v3 rotY(v3 p, float a) { float c = cosf(a), s = sinf(a); return V(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
static v3 rotZ(v3 p, float a) { float c = cosf(a), s = sinf(a); return V(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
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
static float sdBox(v3 p, v3 b, float r) { v3 q = V(fabsf(p.x) - b.x + r, fabsf(p.y) - b.y + r, fabsf(p.z) - b.z + r); v3 m = V(fmaxf(q.x, 0), fmaxf(q.y, 0), fmaxf(q.z, 0)); return len(m) + fminf(fmaxf(q.x, fmaxf(q.y, q.z)), 0) - r; }
static float sdEll(v3 p, v3 r) { float k0 = len(V(p.x / r.x, p.y / r.y, p.z / r.z)), k1 = len(V(p.x / (r.x * r.x), p.y / (r.y * r.y), p.z / (r.z * r.z))); return k0 * (k0 - 1) / (k1 + 1e-6f); }
static float sdCap(v3 p, v3 a, v3 b, float r) { v3 pa = sub(p, a), ba = sub(b, a); float h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1); return len(sub(pa, mul(ba, h))) - r; }

static int SC; // escena
// ---------- materiales ----------
enum { VELVET, FUR, GLOSS, MATTE, LEAF };
typedef struct { v3 col; int kind; float spec; } Mat;

// ---------- gorro ----------
#define NS 90
static v3 spine[NS]; static float rad[NS];
static const float TILT = -0.22f;
static v3 toBand(v3 p) { float c = cosf(TILT), s = sinf(TILT); return V(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
static void buildHat(void) { for (int i = 0; i < NS; i++) { float t = i / (float)(NS - 1); spine[i] = V(1.55f * powf(t, 2.2f), 0.05f + 1.75f * t - 0.95f * powf(t, 3), -0.1f * t); rad[i] = 0.92f * powf(1 - t, 1.25f) + 0.06f; } }
static float hat(v3 p, int *m) {
  float d = 1e9f; for (int i = 0; i < NS; i++) d = smin(d, len(sub(p, spine[i])) - rad[i], 0.06f);
  d += 0.012f * sinf(7 * p.y + 3 * p.x) + 0.01f * (fbm(mul(p, 3)) - 0.5f);
  v3 q = toBand(p); d = fmaxf(d, -(q.y + 0.04f));
  float rx = sqrtf(q.x * q.x + q.z * q.z) - 1.02f; float b = sqrtf(rx * rx + (q.y * 1.15f) * (q.y * 1.15f)) - 0.30f - 0.055f * fbm(mul(p, 6.5f)) - 0.01f * noise(mul(p, 30));
  float c = len(sub(p, V(1.61f, 0.67f, -0.1f))) - 0.33f - 0.055f * fbm(mul(p, 6.5f)) - 0.012f * noise(mul(p, 30));
  *m = 0; if (b < d) { d = b; *m = 1; } if (c < d) { d = c; *m = 1; } return d;
}
// ---------- sandía ----------
static v3 wmLocal(v3 p) { return rotX(rotY(p, 0.55f), -0.18f); }
static float melon(v3 p, int *m) {
  v3 q = wmLocal(p);
  float R = 1.25f, t = 0.24f;
  float r = sqrtf(q.x * q.x + q.y * q.y);
  float d = fmaxf(fmaxf(r - R, fabsf(q.z) - t), -q.y + 0.0f);
  d = fmaxf(d, -(q.y)) ; *m = 2; return d - 0.03f;
}
// ---------- hoja de arce ----------
static float mapleR(float th) {
  // 5 lóbulos puntiagudos con dientes
  float a = th - 1.5708f;
  float lobes = powf(fabsf(cosf(2.5f * a)), 0.6f);
  float r = 0.55f + 0.55f * lobes + 0.05f * cosf(23 * a);
  if (fabsf(a) > 2.6f) r *= 0.55f; // hendidura junto al tallo
  return r;
}
static v3 mapleLocal(v3 p) { return rotZ(rotX(rotY(p, 0.35f), -0.55f), -0.15f); }
static float maple(v3 p, int *m) {
  v3 q = mapleLocal(p);
  q.z -= 0.18f * (q.x * q.x) - 0.06f * q.y; // curvatura
  float th = atan2f(q.y, q.x), r = sqrtf(q.x * q.x + q.y * q.y);
  float d2 = (r - mapleR(th)) * 0.6f;
  float d = fmaxf(d2, fabsf(q.z) - 0.03f);
  float stem = sdCap(q, V(0, -0.15f, 0), V(0.08f, -1.25f, 0.05f), 0.035f);
  *m = 4; if (stem < d) { d = stem; *m = 5; } return d;
}
// ---------- rama de almendro ----------
static float flower(v3 p, v3 c, float s, float rot, int *isCenter) {
  v3 q = rotZ(rotX(sub(p, c), -0.9f), rot);
  float d = 1e9f;
  for (int k = 0; k < 5; k++) { float a = k * 1.2566f; v3 pp = rotZ(q, -a); pp.y -= 0.32f * s; pp.z += 0.06f * s * (pp.y * pp.y) / (s * s * 0.1f + 1e-3f) * 0.0f; d = smin(d, sdEll(pp, V(0.2f * s, 0.3f * s, 0.05f * s)), 0.02f); }
  float cc = len(q) - 0.1f * s;
  *isCenter = cc < d; return fminf(d, cc);
}
static v3 twig(float t) { return V(-1.6f + 3.2f * t, -0.25f + 0.55f * t - 0.5f * (t - 0.5f) * (t - 0.5f) * 2, 0.1f * sinf(3 * t)); }
static float blossom(v3 p, int *m) {
  float d = 1e9f;
  for (int i = 0; i < 40; i++) { float t = i / 39.0f; d = smin(d, len(sub(p, twig(t))) - (0.11f - 0.07f * t), 0.04f); }
  float side = sdCap(p, twig(0.45f), add(twig(0.45f), V(0.35f, 0.55f, 0.1f)), 0.04f); d = smin(d, side, 0.03f);
  d += 0.01f * fbm(mul(p, 12));
  *m = 6; int ic;
  v3 C[4] = {V(-0.55f, 0.18f, 0.25f), V(0.35f, 0.42f, 0.3f), V(1.15f, 0.42f, 0.2f), V(0.15f, 0.95f, 0.25f)};
  float S[4] = {1.0f, 1.15f, 0.9f, 0.8f};
  for (int k = 0; k < 4; k++) { float f = flower(p, C[k], S[k], k * 0.7f, &ic); if (f < d) { d = f; *m = ic ? 8 : 7; } }
  float bud = sdEll(sub(p, V(-1.2f, 0.05f, 0.2f)), V(0.13f, 0.17f, 0.13f)); if (bud < d) { d = bud; *m = 9; }
  return d;
}
// ---------- mariquita ----------
static float ladybug(v3 p, int *m) {
  v3 q = rotY(rotX(p, -0.5f), 0.5f);
  float shell = fmaxf(sdEll(q, V(0.9f, 0.62f, 1.05f)), -q.y);
  float head = sdEll(sub(q, V(0, 0.05f, 1.0f)), V(0.42f, 0.32f, 0.33f));
  float d = shell; *m = 10; if (head < d) { d = head; *m = 11; }
  return d;
}
// ---------- calabaza ----------
static float pumpkin(v3 p, int *m) {
  v3 q = rotX(p, -0.25f);
  float ph = atan2f(q.z, q.x);
  float rib = 1 - 0.09f * powf(1 - fabsf(sinf(4 * ph)), 6);
  float d = sdEll(q, V(1.15f * rib, 0.82f, 1.15f * rib));
  // hundido arriba
  d += 0.18f * expf(-(q.x * q.x + q.z * q.z) * 6) * (q.y > 0);
  float stem = sdCap(q, V(0, 0.55f, 0), V(0.12f, 1.05f, 0.05f), 0.11f) + 0.01f * noise(mul(q, 30));
  *m = 12; if (stem < d) { d = stem; *m = 13; } return d;
}
// ---------- rosa y libro ----------
static float rose(v3 p, int *m) {
  v3 q = rotY(rotX(p, -0.35f), 0.5f);
  float cover = sdBox(sub(q, V(0, -0.35f, 0)), V(1.25f, 0.17f, 0.9f), 0.05f);
  float pages = sdBox(sub(q, V(0.04f, -0.35f, 0)), V(1.2f, 0.13f, 0.86f), 0.02f);
  float coverShell = fmaxf(cover, -sdBox(sub(q, V(0.1f, -0.35f, 0)), V(1.25f, 0.13f, 0.86f), 0.02f));
  float d = coverShell; *m = 14; if (pages < d) { d = pages; *m = 15; }
  // rosa tumbada sobre el libro
  v3 c = V(-0.15f, 0.12f, 0.1f);
  v3 r = rotZ(sub(q, c), 1.2f);
  float bud = 1e9f;
  for (int k = 0; k < 6; k++) { float a = k * 1.047f + (k & 1) * 0.5f; float s = k < 3 ? 1.0f : 0.8f; v3 pp = rotY(r, a); pp.z -= 0.08f * s; bud = smin(bud, sdEll(pp, V(0.24f * s, 0.32f * s, 0.12f * s)), 0.03f); }
  bud = fmaxf(bud, -(sdEll(sub(r, V(0, 0.36f, 0)), V(0.07f, 0.12f, 0.07f))));
  if (bud < d) { d = bud; *m = 16; }
  float stem = sdCap(q, add(c, V(0.25f, -0.05f, 0)), V(1.15f, -0.1f, -0.15f), 0.035f); if (stem < d) { d = stem; *m = 17; }
  float leaf = sdEll(rotZ(sub(q, V(0.65f, -0.02f, 0.18f)), 0.5f), V(0.22f, 0.04f, 0.12f)); if (leaf < d) { d = leaf; *m = 18; }
  return d;
}
// ---------- corazón ----------
static float dot2(float x, float y) { return x * x + y * y; }
static float sdHeart2(float x, float y) { x = fabsf(x); if (y + x > 1) return sqrtf(dot2(x - 0.25f, y - 0.75f)) - 0.35355f; float m = fmaxf(x + y, 0) * 0.5f; return sqrtf(fminf(dot2(x, y - 1), dot2(x - m, y - m))) * (x - y > 0 ? 1 : -1); }
static float heart(v3 p, int *m) {
  v3 q = rotX(rotY(p, 0.38f), 0.12f);
  float S = 1.75f, r = 0.26f, h = 0.08f;
  float d2 = sdHeart2(q.x / S, (q.y + 0.9f) / S) * S + r;
  float wx = d2, wy = fabsf(q.z) - h;
  float d = fminf(fmaxf(wx, wy), 0) + sqrtf(fmaxf(wx, 0) * fmaxf(wx, 0) + fmaxf(wy, 0) * fmaxf(wy, 0)) - r;
  *m = 19; return d;
}
// ---------- confeti ----------
static float confetti(v3 p, int *m) {
  float d = 1e9f; *m = 37;
  v3 A = V(-1.25f, -1.25f, 0), B = V(-0.35f, -0.3f, 0.1f);
  for (int i = 0; i < 30; i++) { float t = i / 29.0f; d = smin(d, len(sub(p, add(A, mul(sub(B, A), t)))) - (0.03f + 0.34f * t), 0.03f); }
  d = fmaxf(d, dot(sub(p, B), nrm(sub(B, A))) - 0.0f);
  for (int k = 0; k < 22; k++) {
    float ang = 0.15f + 1.3f * hash(k, 11, 3), rr = 0.55f + 1.3f * hash(k, 4, 9);
    v3 c = add(B, V(rr * cosf(ang) * 0.9f, rr * sinf(ang) * 0.9f, -0.3f + 0.6f * hash(k, 5, 6)));
    v3 q = rotZ(rotX(rotY(sub(p, c), 6 * hash(k, 7, 8)), 6 * hash(k, 9, 1)), 6 * hash(k, 2, 3));
    float b = (k % 3 == 0) ? len(q) - 0.1f : sdBox(q, V(0.17f, 0.09f, 0.015f), 0.01f);
    if (b < d) { d = b; *m = 21 + (k % 5); }
  }
  for (int s2 = 0; s2 < 2; s2++) for (int i = 0; i < 70; i++) {
    float t = i / 69.0f; float ang = (s2 ? 0.55f : 1.05f); v3 dir = V(cosf(ang), sinf(ang), 0);
    v3 c = add(add(B, mul(dir, 0.2f + 1.5f * t)), V(-dir.y * 0.18f * sinf(14 * t + s2), dir.x * 0.18f * sinf(14 * t + s2), 0.18f * cosf(14 * t + s2)));
    float r = len(sub(p, c)) - 0.06f; if (r < d) { d = r; *m = s2 ? 23 : 22; }
  }
  return d;
}
// ---------- acebo ----------
static float hollyLeaf(v3 p, float ang) {
  v3 q = rotZ(p, -ang); q.x -= 0.62f;
  float u = q.x / 0.62f; float au = fabsf(u);
  float hw = 0.3f * sqrtf(fmaxf(0, 1 - u * u)) * (0.78f + 0.22f * fabsf(cosf(u * 3.1416f * 2.5f)));
  q.z -= 0.16f * fabsf(q.y) + 0.06f * u * u;
  float d2 = fmaxf(fabsf(q.y) - hw, (au - 1) * 0.62f);
  return fmaxf(d2 * 0.75f, fabsf(q.z) - 0.025f);
}
static float holly(v3 p, int *m) {
  v3 q = rotX(p, -0.35f);
  float d = fminf(hollyLeaf(q, 0.45f), hollyLeaf(q, 2.65f)); float l3 = hollyLeaf(add(q, V(0, 0.05f, 0.06f)), -1.25f); d = fminf(d, l3); *m = 26;
  v3 C[3] = {V(-0.12f, 0.12f, 0.2f), V(0.15f, 0.1f, 0.22f), V(0.0f, -0.12f, 0.24f)};
  for (int k = 0; k < 3; k++) { float b = len(sub(q, C[k])) - 0.17f; if (b < d) { d = b; *m = 27; } }
  return d;
}
// ---------- bola de Navidad ----------
static float bauble(v3 p, int *m) {
  float s = len(sub(p, V(0, -0.2f, 0))) - 0.95f; *m = 28; float d = s;
  float cap = sdBox(sub(p, V(0, 0.82f, 0)), V(0.22f, 0.14f, 0.22f), 0.06f); cap -= 0.012f * sinf(atan2f(p.z, p.x) * 18);
  if (cap < d) { d = cap; *m = 29; }
  v3 r = sub(p, V(0, 1.08f, 0)); float tor = sqrtf(dot2(sqrtf(r.x * r.x + r.y * r.y) - 0.14f, r.z)) - 0.035f; if (tor < d) { d = tor; *m = 29; }
  return d;
}
// ---------- tulipán ----------
static float tulip(v3 p, int *m) {
  v3 q = rotZ(rotX(p, -0.3f), -0.12f); v3 c = V(0, 0.35f, 0);
  float d = 1e9f;
  for (int k = 0; k < 6; k++) { float a = k * 1.047f + (k & 1) * 0.2f; float s = (k & 1) ? 0.92f : 1.0f; v3 pp = rotX(rotY(sub(q, c), a), (k & 1) ? 0.08f : 0.16f); pp.z -= 0.2f * s; d = smin(d, sdEll(sub(pp, V(0, 0.08f, 0)), V(0.27f * s, 0.55f * s, 0.11f)), 0.04f); }
  *m = 30;
  float stem = sdCap(q, V(0, 0.0f, 0), V(0.1f, -1.5f, 0), 0.055f); if (stem < d) { d = stem; *m = 31; }
  float leaf = sdEll(rotZ(sub(q, V(0.28f, -0.95f, 0.05f)), -0.45f), V(0.14f, 0.6f, 0.035f)); if (leaf < d) { d = leaf; *m = 31; }
  return d;
}
// ---------- margarita ----------
static float daisy(v3 p, int *m) {
  v3 q = rotZ(rotX(p, 1.05f), 0.2f);
  float d = sdEll(q, V(0.3f, 0.14f, 0.3f)) - 0.01f * noise(mul(q, 40)); *m = 33;
  for (int k = 0; k < 18; k++) { float a = k * 0.349f; v3 pp = rotY(q, a); pp.x -= 0.68f; pp.y += 0.04f * (pp.x * pp.x) + 0.02f; float pe = sdEll(pp, V(0.42f, 0.03f, 0.11f)); if (pe < d) { d = pe; *m = 32; } }
  return d;
}
// ---------- bellota ----------
static float acorn(v3 p, int *m) {
  v3 q = rotZ(p, 0.35f);
  float nut = sdEll(sub(q, V(0, -0.3f, 0)), V(0.55f, 0.75f, 0.55f)); float tip = len(sub(q, V(0, -1.05f, 0))) - 0.05f; nut = smin(nut, tip, 0.12f);
  float d = nut; *m = 34;
  float cap = fmaxf(sdEll(sub(q, V(0, 0.18f, 0)), V(0.66f, 0.42f, 0.66f)), -(q.y - 0.02f)) - 0.025f * noise(mul(q, 22));
  if (cap < d) { d = cap; *m = 35; }
  float st = sdCap(q, V(0, 0.5f, 0), V(0.08f, 0.85f, 0), 0.06f); if (st < d) { d = st; *m = 35; }
  return d;
}
// ---------- castaña ----------
static float chestnut(v3 p, int *m) {
  v3 q = rotY(rotZ(p, -0.25f), 0.4f);
  float d = sdEll(q, V(0.85f, 0.78f, 0.5f)); d = fmaxf(d, -(q.y + 0.6f)) - 0.05f;
  d = smin(d, sdCap(q, V(0, 0.6f, 0), V(0, 0.95f, 0), 0.04f), 0.15f);
  *m = 36; return d;
}

// ---------- ramas (primavera, otoño, Sant Jordi): entran por la derecha ----------
static v3 bspine(float t) { return V(2.9f - 5.0f * t, 0.55f + 0.32f * sinf(2.4f * t + 0.4f) - 0.55f * t * t, 0.15f * sinf(4 * t)); }
#define NTW 6
static v3 TW[NTW][3];
static float segWood(v3 p, v3 a, v3 b, float ra, float rb) { v3 pa = sub(p, a), ba = sub(b, a); float h = clampf(dot(pa, ba) / dot(ba, ba), 0, 1); return len(sub(pa, mul(ba, h))) - mixf(ra, rb, h); }
static void buildTwigs(void) {
  float ts[NTW] = {0.2f, 0.36f, 0.5f, 0.64f, 0.78f, 0.9f};
  v3 dirs[NTW] = {V(-0.5f, 0.75f, 0.1f), V(-0.35f, -0.6f, 0.2f), V(-0.55f, 0.55f, -0.1f), V(-0.4f, -0.55f, 0.15f), V(-0.6f, 0.45f, 0.1f), V(-0.5f, -0.35f, 0.1f)};
  for (int k = 0; k < NTW; k++) { v3 o = bspine(ts[k]); float L = 0.55f + 0.25f * hash(k, 2, 5); TW[k][0] = o; TW[k][1] = add(o, mul(dirs[k], L * 0.55f)); TW[k][2] = add(TW[k][1], add(mul(dirs[k], L * 0.5f), V(-0.2f, 0.1f * ((k & 1) ? -1 : 1), 0))); }
}
static float branchWood(v3 p, float thick) {
  float d = 1e9f;
  for (int i = 0; i < 24; i++) { float t0 = i / 24.0f, t1 = (i + 1) / 24.0f; d = smin(d, segWood(p, bspine(t0), bspine(t1), thick * (0.13f * (1 - t0) + 0.022f), thick * (0.13f * (1 - t1) + 0.022f)), 0.02f); }
  for (int k = 0; k < NTW; k++) { d = smin(d, segWood(p, TW[k][0], TW[k][1], thick * 0.04f, thick * 0.03f), 0.03f); d = smin(d, segWood(p, TW[k][1], TW[k][2], thick * 0.03f, thick * 0.016f), 0.02f); }
  return d + 0.006f * fbm(mul(p, 14));
}
static int NB; static v3 BP[48]; static float BS[48];
static void buildBlooms(void) {
  buildTwigs(); NB = 0;
  for (int k = 0; k < 16; k++) { float t = 0.04f + 0.94f * k / 15.0f; v3 c = bspine(t); float a = 6.28f * hash(k, 3, 7); float w = 0.13f * (1 - t) + 0.05f; BP[NB] = add(c, V(0.1f * cosf(a), (w + 0.06f) * ((k & 1) ? 1 : -0.8f), 0.2f)); BS[NB++] = 0.75f + 0.35f * hash(k, 1, 9); }
  for (int k = 0; k < NTW; k++) for (int j = 0; j < 4 && NB < 48; j++) { float t = 0.35f + 0.65f * j / 3.0f; v3 c = j < 2 ? add(TW[k][0], mul(sub(TW[k][1], TW[k][0]), 0.5f + t)) : add(TW[k][1], mul(sub(TW[k][2], TW[k][1]), t)); BP[NB] = add(c, V(0.05f * (hash(k, j, 1) - 0.5f), 0.08f * (hash(k, j, 2) - 0.5f), 0.15f)); BS[NB++] = 0.6f + 0.35f * hash(k, j, 3); }
}
static float cherryFlower(v3 p, v3 c, float s, float rot, int *center) {
  v3 q = rotZ(rotX(sub(p, c), -1.0f), rot); float d = 1e9f;
  for (int k = 0; k < 5; k++) { v3 pp = rotZ(q, -k * 1.2566f); pp.y -= 0.17f * s; pp.z -= 0.25f * pp.y * pp.y / s; float e = sdEll(pp, V(0.13f * s, 0.17f * s, 0.03f * s)); float notch = len(sub(pp, V(0, 0.19f * s, 0))) - 0.04f * s; d = smin(d, fmaxf(e, -notch), 0.015f); }
  float cc = len(q) - 0.05f * s; *center = cc < d; return fminf(d, cc);
}
static float branchSpring(v3 p, int *m) {
  float d = branchWood(p, 1.0f); *m = 40; int ic;
  for (int k = 0; k < NB; k++) { if (len(sub(p, BP[k])) > 0.5f) continue; float f = (k % 5 == 4) ? sdEll(sub(p, BP[k]), V(0.06f, 0.085f, 0.06f)) : cherryFlower(p, BP[k], BS[k], k * 0.9f, &ic); if (f < d) { d = f; *m = (k % 5 == 4) ? 43 : (ic ? 42 : 41); } }
  return d;
}
static float branchAutumn(v3 p, int *m) {
  float d = branchWood(p, 1.0f); *m = 40;
  for (int k = 0; k < NB; k++) {
    v3 c = add(BP[k], V(0, -0.12f, 0)); if (len(sub(p, c)) > 0.6f) continue;
    v3 q = rotX(rotZ(sub(p, c), 0.6f + 2.4f * hash(k, 8, 4)), -0.7f); q.z -= 0.25f * q.x * q.x;
    float s = BS[k] * 0.62f; float u = q.y / (0.4f * s);
    float hw = 0.22f * s * sqrtf(fmaxf(0, 1 - u * u)) * (1 - 0.35f * u) * (0.85f + 0.15f * fabsf(cosf(u * 9)));
    float lf = fmaxf(fmaxf(fabsf(q.x) - hw, fabsf(q.y) - 0.4f * s) * 0.7f, fabsf(q.z) - 0.015f);
    if (lf < d) { d = lf; *m = 50 + k; }
  }
  return d;
}
static float branchRoses(v3 p, int *m) {
  float d = branchWood(p, 0.75f); *m = 47;
  for (int k = 0; k < NB; k++) {
    if (k % 3 == 2) { v3 c = add(BP[k], V(0.1f, -0.1f, 0)); v3 q = rotX(rotZ(sub(p, c), 0.4f + 2.0f * hash(k, 2, 2)), -0.6f); q.z -= 0.6f * q.x * q.x; float lf = sdEll(q, V(0.12f, 0.24f, 0.02f)) + 0.004f * fabsf(sinf(q.y * 70)); if (lf < d) { d = lf; *m = 46; } continue; }
    v3 c = BP[k]; if (len(sub(p, c)) > 0.5f) continue; float s = BS[k] * 1.05f;
    v3 r = rotX(rotZ(sub(p, c), 0.3f * hash(k, 4, 4)), -0.5f); float bud = 1e9f;
    for (int j = 0; j < 7; j++) { float a = j * 0.9f + (j & 1) * 0.45f; float ss = j < 3 ? 0.65f : 1.0f; v3 pp = rotY(r, a); pp.z -= 0.09f * s * ss; bud = smin(bud, sdEll(pp, V(0.17f * s * ss, 0.2f * s * ss, 0.07f * s)), 0.02f); }
    bud = fmaxf(bud, -sdEll(sub(r, V(0, 0.2f * s, 0)), V(0.05f * s, 0.08f * s, 0.05f * s)));
    if (bud < d) { d = bud; *m = 45; }
  }
  return d;
}
static float scene(v3 p, int *m) {
  int mm = 0; float d;
  switch (SC) {
    case 0: d = hat(p, &mm); break; case 1: d = melon(p, &mm); break; case 2: d = maple(p, &mm); break;
    case 3: d = blossom(p, &mm); break; case 4: d = ladybug(p, &mm); break; case 5: d = pumpkin(p, &mm); break;
    case 6: d = rose(p, &mm); break; case 7: d = heart(p, &mm); break; case 8: d = confetti(p, &mm); break;
    case 9: d = holly(p, &mm); break; case 10: d = bauble(p, &mm); break; case 11: d = tulip(p, &mm); break;
    case 12: d = daisy(p, &mm); break; case 13: d = acorn(p, &mm); break; case 14: d = chestnut(p, &mm); break;
    case 15: d = branchSpring(p, &mm); break; case 16: d = branchAutumn(p, &mm); break; default: d = branchRoses(p, &mm);
  }
  if (m) *m = mm; return d;
}
static float sceneD(v3 p) { return scene(p, 0); }

static Mat material(int m, v3 p, v3 n) {
  Mat r = {V(1, 1, 1), MATTE, 0};
  switch (m) {
    case 0: r.col = V(0.62f, 0.03f, 0.06f); r.kind = VELVET; break;
    case 1: r.col = V(0.98f, 0.98f, 1.0f); r.kind = FUR; break;
    case 2: { // sandía: corteza, franja blanca, pulpa con pepitas
      v3 q = wmLocal(p); float rr = sqrtf(q.x * q.x + q.y * q.y); float R = 1.25f;
      if (rr > R - 0.1f) { float stripe = 0.5f + 0.5f * sinf(atan2f(q.y, q.x) * 26 + 3 * noise(mul(q, 6))); r.col = mix3(V(0.06f, 0.28f, 0.08f), V(0.18f, 0.48f, 0.16f), stripe); r.kind = GLOSS; r.spec = 0.35f; }
      else if (rr > R - 0.2f) { r.col = V(0.86f, 0.93f, 0.72f); r.kind = MATTE; }
      else {
        r.col = mix3(V(0.88f, 0.12f, 0.16f), V(0.97f, 0.32f, 0.33f), clampf(rr / R, 0, 1)); r.kind = GLOSS; r.spec = 0.25f;
        r.col = mul(r.col, 0.9f + 0.18f * noise(mul(q, 22)));
        if (fabsf(q.z) > 0.18f && q.y > 0.02f) for (int k = 0; k < 7; k++) { float a = 0.35f + k * 0.4f; v3 s = V(0.64f * cosf(a), 0.64f * sinf(a), 0); v3 dd = sub(V(q.x, q.y, 0), s); dd = rotZ(dd, -a); if ((dd.x * dd.x) / 0.0028f + (dd.y * dd.y) / 0.0011f < 1) { r.col = V(0.05f, 0.03f, 0.02f); r.spec = 0.6f; } }
      }
    } break;
    case 4: { v3 q = mapleLocal(p); float rr = sqrtf(q.x * q.x + q.y * q.y); float th = atan2f(q.y, q.x);
      r.col = mix3(V(0.78f, 0.12f, 0.06f), V(0.96f, 0.55f, 0.08f), clampf(rr / 1.1f, 0, 1) * (0.7f + 0.3f * noise(mul(q, 4))));
      float vein = 1e9f; for (int k = 0; k < 5; k++) { float a = 1.5708f + (k - 2) * 1.2566f; float dv = fabsf(sinf(th - a)) * rr; if (cosf(th - a) > 0) vein = fminf(vein, dv); }
      if (vein < 0.018f) r.col = mul(r.col, 0.72f);
      r.kind = LEAF; } break;
    case 5: r.col = V(0.35f, 0.2f, 0.08f); break;
    case 6: r.col = mul(V(0.36f, 0.24f, 0.16f), 0.75f + 0.5f * fbm(mul(p, 9))); break;
    case 7: { r.col = mix3(V(1.0f, 0.97f, 0.97f), V(0.98f, 0.72f, 0.8f), clampf(0.35f - p.z * 0.4f + 0.4f * noise(mul(p, 6)), 0, 1)); r.kind = LEAF; } break;
    case 8: r.col = V(0.95f, 0.72f, 0.2f); break;
    case 9: r.col = V(0.92f, 0.45f, 0.58f); r.kind = LEAF; break;
    case 10: { v3 q = rotY(rotX(p, -0.5f), 0.5f); r.col = V(0.82f, 0.06f, 0.05f); r.kind = GLOSS; r.spec = 0.9f;
      v3 sp[7] = {V(0.38f, 0.45f, 0.35f), V(-0.38f, 0.45f, 0.35f), V(0.5f, 0.3f, -0.3f), V(-0.5f, 0.3f, -0.3f), V(0.25f, 0.5f, -0.6f), V(-0.25f, 0.5f, -0.6f), V(0, 0.6f, 0.05f)};
      for (int k = 0; k < 7; k++) if (len(sub(q, sp[k])) < 0.17f) r.col = V(0.03f, 0.03f, 0.03f);
      if (fabsf(q.x) < 0.025f && q.z < 0.75f) r.col = V(0.03f, 0.03f, 0.03f); } break;
    case 11: { v3 q = rotY(rotX(p, -0.5f), 0.5f); r.col = V(0.04f, 0.04f, 0.05f); r.kind = GLOSS; r.spec = 0.8f; if (len(sub(V(fabsf(q.x), q.y, q.z), V(0.2f, 0.2f, 1.22f))) < 0.09f) r.col = V(0.95f, 0.95f, 0.92f); } break;
    case 12: { v3 q = rotX(p, -0.25f); float ph = atan2f(q.z, q.x); float g = powf(1 - fabsf(sinf(4 * ph)), 6); r.col = mix3(V(0.98f, 0.5f, 0.08f), V(0.8f, 0.32f, 0.04f), g); r.col = mul(r.col, 0.92f + 0.12f * noise(mul(q, 14))); r.kind = GLOSS; r.spec = 0.3f; } break;
    case 13: r.col = mix3(V(0.33f, 0.4f, 0.16f), V(0.45f, 0.36f, 0.2f), noise(mul(p, 8))); break;
    case 14: r.col = V(0.1f, 0.32f, 0.36f); r.kind = GLOSS; r.spec = 0.25f; break;
    case 15: { r.col = V(0.96f, 0.93f, 0.85f); float lines = 0.92f + 0.08f * sinf(p.y * 400); r.col = mul(r.col, lines); } break;
    case 16: r.col = V(0.72f, 0.03f, 0.07f); r.kind = VELVET; break;
    case 17: r.col = V(0.18f, 0.42f, 0.16f); break;
    case 18: r.col = V(0.16f, 0.46f, 0.18f); r.kind = LEAF; break;
    case 19: r.col = V(0.86f, 0.06f, 0.16f); r.kind = GLOSS; r.spec = 1.0f; break;
    case 20: case 21: r.col = V(0.98f, 0.78f, 0.16f); r.kind = GLOSS; r.spec = 0.8f; break;
    case 22: r.col = V(0.0f, 0.68f, 0.64f); r.kind = GLOSS; r.spec = 0.6f; break;
    case 23: r.col = V(0.92f, 0.28f, 0.46f); r.kind = GLOSS; r.spec = 0.6f; break;
    case 24: r.col = V(0.42f, 0.36f, 0.92f); r.kind = GLOSS; r.spec = 0.6f; break;
    case 25: r.col = V(0.98f, 0.98f, 0.98f); r.kind = GLOSS; r.spec = 0.6f; break;
    case 26: { r.col = mul(V(0.06f, 0.34f, 0.14f), 0.85f + 0.3f * noise(mul(p, 5))); r.kind = GLOSS; r.spec = 0.7f; } break;
    case 27: r.col = V(0.84f, 0.04f, 0.06f); r.kind = GLOSS; r.spec = 1.0f; break;
    case 28: { float yy = p.y + 0.2f; r.col = V(0.72f, 0.03f, 0.08f); r.kind = GLOSS; r.spec = 1.2f; if (fabsf(yy) < 0.12f || fabsf(yy - 0.42f) < 0.035f || fabsf(yy + 0.42f) < 0.035f) r.col = V(0.92f, 0.72f, 0.3f); } break;
    case 29: r.col = V(0.86f, 0.68f, 0.3f); r.kind = GLOSS; r.spec = 1.2f; break;
    case 30: { v3 q = rotZ(rotX(p, -0.3f), -0.12f); r.col = mix3(V(0.98f, 0.82f, 0.32f), V(0.94f, 0.3f, 0.42f), clampf((q.y - 0.0f) / 0.5f, 0, 1)); r.kind = LEAF; } break;
    case 31: r.col = V(0.22f, 0.52f, 0.2f); r.kind = LEAF; break;
    case 32: r.col = V(0.99f, 0.99f, 0.97f); r.kind = LEAF; break;
    case 33: r.col = mix3(V(0.98f, 0.76f, 0.1f), V(0.86f, 0.52f, 0.05f), noise(mul(p, 30))); break;
    case 34: { v3 q = rotZ(p, 0.35f); r.col = mix3(V(0.62f, 0.38f, 0.14f), V(0.78f, 0.55f, 0.22f), 0.5f + 0.5f * sinf(atan2f(q.z, q.x) * 9 + 4 * noise(mul(q, 3)))); r.kind = GLOSS; r.spec = 0.5f; } break;
    case 35: r.col = mul(V(0.45f, 0.33f, 0.2f), 0.7f + 0.5f * noise(mul(p, 26))); break;
    case 36: { v3 q = rotY(rotZ(p, -0.25f), 0.4f); r.col = mix3(V(0.32f, 0.14f, 0.05f), V(0.48f, 0.24f, 0.1f), noise(V(q.x * 3, q.y * 14, q.z * 3))); r.kind = GLOSS; r.spec = 0.8f; if (q.y < -0.48f) r.col = V(0.78f, 0.66f, 0.5f); } break;
    case 37: { v3 ax = nrm(V(0.9f, 0.95f, 0.1f)); float t = dot(add(p, V(1.25f, 1.25f, 0)), ax); r.col = (((int)floorf(t * 6)) & 1) ? V(0.98f, 0.8f, 0.2f) : V(0.0f, 0.62f, 0.62f); r.kind = GLOSS; r.spec = 0.6f; } break;
    case 40: r.col = mul(V(0.24f, 0.17f, 0.15f), 0.8f + 0.4f * fbm(mul(p, 10))); break;
    case 41: { r.col = mix3(V(1.0f, 0.8f, 0.88f), V(0.97f, 0.5f, 0.7f), clampf(0.3f + 0.7f * noise(mul(p, 9)), 0, 1)); r.kind = LEAF; } break;
    case 42: r.col = V(0.82f, 0.25f, 0.45f); break;
    case 43: r.col = V(0.88f, 0.3f, 0.5f); r.kind = LEAF; break;
    case 45: r.col = V(0.74f, 0.03f, 0.07f); r.kind = VELVET; break;
    case 46: r.col = V(0.14f, 0.4f, 0.16f); r.kind = LEAF; break;
    case 47: r.col = V(0.2f, 0.38f, 0.16f); break;
  }
  if (m >= 50) { int k = m - 50; v3 C[4] = {V(0.86f, 0.3f, 0.06f), V(0.95f, 0.6f, 0.1f), V(0.72f, 0.14f, 0.08f), V(0.9f, 0.45f, 0.08f)}; r.col = mul(C[(int)(hash(k, 6, 6) * 3.99f)], 0.85f + 0.3f * noise(mul(p, 6))); r.kind = LEAF; }
  return r;
}
static v3 normal(v3 p) { float e = 0.003f; return nrm(V(sceneD(add(p, V(e, 0, 0))) - sceneD(sub(p, V(e, 0, 0))), sceneD(add(p, V(0, e, 0))) - sceneD(sub(p, V(0, e, 0))), sceneD(add(p, V(0, 0, e))) - sceneD(sub(p, V(0, 0, e))))); }
static float ao(v3 p, v3 n) { float o = 0, w = 1; for (int i = 1; i <= 5; i++) { float h = 0.04f * i; o += w * (h - sceneD(add(p, mul(n, h)))); w *= 0.6f; } return clampf(1 - 2.2f * o, 0, 1); }
static float shadow(v3 p, v3 l) { float res = 1, t = 0.03f; for (int i = 0; i < 40 && t < 4; i++) { float h = sceneD(add(p, mul(l, t))); if (h < 0.001f) return 0.3f; res = fminf(res, 9 * h / t); t += clampf(h, 0.02f, 0.25f); } return 0.3f + 0.7f * clampf(res, 0, 1); }

int main(int argc, char **argv) {
  const char *names[] = {"gorro", "sandia", "arce", "almendro", "mariquita", "calabaza", "rosa", "corazon", "confeti", "acebo", "bola", "tulipan", "margarita", "bellota", "castana", "rama_primavera", "rama_otono", "rama_rosas"};
  SC = 0; for (int k = 0; k < 18; k++) if (argc > 1 && !strcmp(argv[1], names[k])) SC = k;
  int W = argc > 2 ? atoi(argv[2]) : 800, H = W;
  buildHat(); buildBlooms();
  float x0 = -2.0f, x1 = 2.4f, y1 = 2.2f, y0 = y1 - (x1 - x0);
  if (SC != 0) { x0 = -1.9f; x1 = 1.9f; y1 = 1.9f; y0 = -1.9f; }
  if (SC >= 15) { x0 = -2.6f; x1 = 2.9f; y1 = 1.8f; y0 = -0.9f; H = (int)(W * (y1 - y0) / (x1 - x0)); }
  v3 L = nrm(V(-0.55f, 0.75f, 0.55f)), L2 = nrm(V(0.8f, 0.1f, 0.4f));
  printf("P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n", W, H);
  unsigned char *row = malloc(W * 4);
  for (int j = 0; j < H; j++) {
    for (int i = 0; i < W; i++) {
      v3 ro = V(x0 + (x1 - x0) * (i + 0.5f) / W, y1 - (y1 - y0) * (j + 0.5f) / H, 4.0f), rd = nrm(V(0, -0.04f, -1));
      float t = 0; int hit = 0, m = 0;
      for (int s = 0; s < 240 && t < 9; s++) { float d = scene(add(ro, mul(rd, t)), &m); if (d < 0.0015f) { hit = 1; break; } t += d * 0.7f; }
      float r = 0, g = 0, b = 0, a = 0;
      if (hit) {
        v3 p = add(ro, mul(rd, t)), n = normal(p), v = mul(rd, -1);
        Mat mt = material(m, p, n);
        float occ = ao(p, n), sh = shadow(add(p, mul(n, 0.01f)), L);
        float ndl = dot(n, L), ndv = clampf(dot(n, v), 0, 1);
        v3 h = nrm(add(L, v)); float spec = powf(clampf(dot(n, h), 0, 1), 60) * mt.spec * sh;
        v3 c;
        if (mt.kind == VELVET) { float diff = clampf((ndl + 0.35f) / 1.35f, 0, 1) * sh; float sheen = powf(1 - ndv, 2.6f); float base = 0.3f + 0.85f * diff + 0.25f * clampf(dot(n, L2), 0, 1); c = add(mul(mt.col, base), mul(V(0.55f, 0.1f, 0.12f), sheen)); c = mul(c, occ * (0.92f + 0.16f * noise(mul(p, 60)))); }
        else if (mt.kind == FUR) { float diff = clampf((ndl + 0.55f) / 1.55f, 0, 1) * sh; float base = (0.58f + 0.52f * diff) * (0.9f + 0.1f * noise(mul(p, 55))) * (0.62f + 0.38f * occ); c = add(mul(mt.col, base), mul(V(1, 1, 1), powf(1 - ndv, 3) * 0.25f)); }
        else if (mt.kind == LEAF) { float diff = clampf((ndl + 0.5f) / 1.5f, 0, 1) * sh; float back = clampf(-ndl, 0, 1) * 0.35f; c = mul(mt.col, (0.35f + 0.75f * diff + back) * (0.7f + 0.3f * occ)); c = add(c, mul(V(1, 1, 1), powf(clampf(dot(n, h), 0, 1), 30) * 0.12f * sh)); }
        else { float diff = clampf(ndl, 0, 1) * sh; float fill = clampf(dot(n, L2), 0, 1) * 0.22f; c = mul(mt.col, (0.28f + 0.8f * diff + fill) * (0.55f + 0.45f * occ)); float fres = powf(1 - ndv, 4) * 0.25f * (mt.kind == GLOSS); c = add(c, V(spec + fres, spec + fres, spec + fres)); }
        r = c.x; g = c.y; b = c.z; a = 1;
      }
      unsigned char *px = row + i * 4;
      px[0] = (unsigned char)(255 * clampf(powf(r, 1 / 1.15f), 0, 1)); px[1] = (unsigned char)(255 * clampf(powf(g, 1 / 1.15f), 0, 1));
      px[2] = (unsigned char)(255 * clampf(powf(b, 1 / 1.15f), 0, 1)); px[3] = (unsigned char)(255 * a);
    }
    fwrite(row, 1, W * 4, stdout);
  }
  return 0;
}
