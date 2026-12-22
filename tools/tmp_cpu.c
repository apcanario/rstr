#include <stdio.h>
#include <immintrin.h>
int main(void) { unsigned a = 2166136261u, b = a, c = a, d = a; 
  for (unsigned i = 0; i < 200000; i++) { float x = 0.5f + i * 0.00037f, o[4]; unsigned u;
#define ADD(v, h) _mm_storeu_ps(o, v); __builtin_memcpy(&u, o, 4); h = (h ^ u) * 16777619u;
    ADD(_mm_rcp_ps(_mm_set1_ps(x)), a) ADD(_mm_rsqrt_ps(_mm_set1_ps(x)), b) ADD(_mm_sqrt_ps(_mm_set1_ps(x)), c) ADD(_mm_div_ps(_mm_set1_ps(1), _mm_set1_ps(x)), d) }
  printf("RESULT rcpps %x rsqrtps %x sqrtps %x divps %x\n", a, b, c, d); }
