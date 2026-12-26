/* The memory order of x86 between two threads ("message passing").
   The writer stores data, then sets a flag with xchg, as a latch of
   rayon does. The reader waits for the flag with a plain load, then
   reads the data with a plain load. On x86, the reader always sees the
   data. Mode 1 has a locked instruction between the two loads. */
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SLOTS 4096
struct line { int v; char pad[124]; };
static struct line data[SLOTS] __attribute__((aligned(128)));
static struct line flag[SLOTS] __attribute__((aligned(128)));
static atomic_int go, ready, done;
static int rounds, mode;
static long bad;

static inline int load(int *p) { int v; asm volatile("movl %1,%0" : "=r"(v) : "m"(*p) : "memory"); return v; }
static inline void store(int *p, int v) { asm volatile("movl %1,%0" : "=m"(*p) : "r"(v) : "memory"); }
static inline void swap(int *p, int v) { asm volatile("xchgl %0,%1" : "+r"(v), "+m"(*p) : : "memory"); }
static inline void locked(void) { int t = 0; asm volatile("lock orl $0,%0" : "+m"(t) : : "memory", "cc"); }

static void *writer(void *a) {
  for (int r = 1; r <= rounds; r++) {
    while (atomic_load(&go) != r) {}
    for (int i = 0; i < SLOTS; i++) { store(&data[i].v, r); swap(&flag[i].v, r); }
    atomic_store(&done, r);
  }
  return 0;
}

int main(int argc, char **argv) {
  rounds = argc > 1 ? atoi(argv[1]) : 2000;
  int status = 0;
  for (mode = 0; mode < 2; mode++) {
    memset(data, 0, sizeof data); memset(flag, 0, sizeof flag);
    go = done = 0; bad = 0;
    pthread_t t;
    if (pthread_create(&t, 0, writer, 0)) return 2;
    int sum = 0;
    for (int r = 1; r <= rounds; r++) {
      for (int i = 0; i < SLOTS; i++) sum += load(&data[i].v);
      atomic_store(&go, r);
      for (int i = 0; i < SLOTS; i++) {
        while (load(&flag[i].v) != r) {}
        if (mode) locked();
        if (load(&data[i].v) != r) bad++;
      }
      while (atomic_load(&done) != r) {}
    }
    pthread_join(t, 0);
    printf("order: %s: %ld of %ld reads gave old data\n",
           mode ? "a locked instruction between the loads" : "two plain loads", bad, (long)rounds * SLOTS);
    fflush(stdout);
    if (bad && !mode) status = 1;
    if (sum == 42) puts("");
  }
  return status;
}
