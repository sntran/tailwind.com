/* The full barrier of x86 between two threads ("store buffering").
   Each thread stores to its own variable, runs a barrier, and loads the
   variable of the other thread. With a full barrier, one of the two
   threads must see the store of the other. pop() and steal() of the job
   queue of rayon need this. With no barrier, each x86 CPU breaks the
   rule at times: this mode shows that the test can see it. */
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>

struct line { volatile int v; char pad[252]; };
static struct line x, y, turn[2] __attribute__((aligned(256)));
static int count, mode;
static unsigned char *seen[2];
static const char *const names[] = {"no barrier (the control)", "mfence", "lock orl $0,-64(%rsp)", "xchg of a variable of the thread", "lock cmpxchg of a variable of the thread", "lock orl on one side, lock cmpxchg on the other"};

static inline void barrier(int m, int me, int *own) {
  int v = 1;
  if (m == 5) m = me ? 4 : 2;
  switch (m) {
    case 0: asm volatile("" : : : "memory"); break;
    case 1: asm volatile("mfence" : : : "memory"); break;
    case 2: asm volatile("lock orl $0,-64(%%rsp)" : : : "memory", "cc"); break;
    case 3: asm volatile("xchgl %0,%1" : "+r"(v), "+m"(*own) : : "memory"); break;
    case 4: { int a = 0; asm volatile("lock cmpxchgl %2,%1" : "+a"(a), "+m"(*own) : "r"(v) : "memory", "cc"); *(volatile int *)own = 0; break; }
  }
}

static void *side(void *p) {
  int me = (int)(long)p;
  volatile int *mine = me ? &y.v : &x.v, *other = me ? &x.v : &y.v;
  int own[64] = {0};
  unsigned r = 1 + me;
  for (int i = 1; i <= count; i++) {
    /* Meet the other thread, then wait for a short time that changes. */
    __atomic_store_n(&turn[me].v, i, __ATOMIC_SEQ_CST);
    while (__atomic_load_n(&turn[!me].v, __ATOMIC_ACQUIRE) < i) {}
    r = r * 1103515245 + 12345;
    for (volatile int k = (r >> 16) & 15; k > 0; k--) {}
    int v;
    asm volatile("movl %1,%0" : "=m"(*mine) : "r"(i) : "memory");
    barrier(mode, me, own + 32);
    asm volatile("movl %1,%0" : "=r"(v) : "m"(*other) : "memory");
    seen[me][i] = v >= i;
  }
  return 0;
}

int main(int argc, char **argv) {
  int status = 0;
  count = argc > 1 ? atoi(argv[1]) : 2000000;
  seen[0] = calloc(count + 1, 1), seen[1] = calloc(count + 1, 1);
  for (mode = 0; mode < 6; mode++) {
    pthread_t t[2];
    long bad = 0;
    x.v = y.v = turn[0].v = turn[1].v = 0;
    for (long i = 0; i < 2; i++) if (pthread_create(&t[i], 0, side, (void *)i)) return 2;
    for (int i = 0; i < 2; i++) pthread_join(t[i], 0);
    for (int i = 1; i <= count; i++) bad += !seen[0][i] && !seen[1][i];
    printf("barrier: %-48s %8ld of %d wrong\n", names[mode], bad, count);
    fflush(stdout);
    if (mode && bad) status = 1;
    if (!mode && !bad) status |= 4;
  }
  return status;
}
