/* The memory order of x86 for a variable on the stack of a thread that
   another thread writes ("message passing"). A join of rayon does this:
   the owner of the stack waits for a flag, then reads the result.

   The writer stores the data, then sets the flag with xchg. The reader
   owns the stack. It loads the flag until it is set, then it loads the
   data. On x86, the reader always sees the new data. The modes differ
   only in the instructions of the reader. */
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

#define FLAG 0x400
#define DATA 0x800
#define SIZE 0x1000
struct word { volatile int v; char pad[252]; };
static struct word go __attribute__((aligned(256)));
static char *volatile frame;
static volatile int stop;

static void *writer(void *arg) {
  int seen = 0;
  unsigned r = 1;
  for (;;) {
    int i;
    while ((i = go.v) == seen) if (stop) return 0;
    seen = i;
    char *f = frame;
    r = r * 1103515245 + 12345;
    /* Own the line of the flag, so the next load of the reader is slow. */
    asm volatile("movl %1,%0" : "=m"(*(int *)(f + FLAG + 32)) : "r"(i) : "memory");
    for (int k = (r >> 16) & 31; k > 0; k--) asm volatile("");
    asm volatile("movl %1,%0" : "=m"(*(int *)(f + DATA)) : "r"(i) : "memory");
    asm volatile("xchgl %0,%1" : "+r"(i), "+m"(*(int *)(f + FLAG)) : : "memory");
  }
}

#define STR2(x) #x
#define STR(x) STR2(x)
/* Loop: load the old data (it stays in the cache), start the writer, wait
   for the flag with WAIT, run MIDDLE, load the data to %edx with LOAD. */
#define READER(name, WAIT, MIDDLE, LOAD)                                     \
  static __attribute__((noinline)) long name(int n) {                        \
    long bad = 0;                                                            \
    asm volatile(                                                            \
        "push %%rbp\n\tmov %%rsp,%%rbp\n\tand $-4096,%%rsp\n\t"              \
        "sub $" STR(SIZE) "*2,%%rsp\n\t"                                     \
        "movl $0," STR(FLAG) "(%%rsp)\n\tmovl $0," STR(DATA) "(%%rsp)\n\t"   \
        "mov %%rsp,%%r13\n\tmov %%rsp,%[frame]\n\tmov $1,%%r12d\n"           \
        "1:\tmovl " STR(DATA) "(%%rsp),%%edx\n\t"                            \
        "mov %%r12d,%%eax\n\txchgl %%eax,%[go]\n"                            \
        "2:\tmovl " WAIT ",%%eax\n\tcmp %%r12d,%%eax\n\tjne 2b\n\t"          \
        MIDDLE LOAD                                                          \
        "cmp %%r12d,%%edx\n\tje 3f\n\tinc %[bad]\n"                          \
        "3:\tinc %%r12d\n\tcmp %[n],%%r12d\n\tjle 1b\n\t"                    \
        "mov %%rbp,%%rsp\n\tpop %%rbp"                                       \
        : [bad] "+b"(bad), [go] "+m"(go.v), [frame] "=m"(frame)              \
        : [n] "r"(n)                                                         \
        : "rax", "rcx", "rdx", "rsi", "rdi", "r12", "r13", "memory", "cc");  \
    return bad;                                                              \
  }
#define COPY "lea " STR(DATA) "(%%rsp),%%rsi\n\tlea 0xc00(%%rsp),%%rdi\n\tmov $14,%%ecx\n\trep movsq\n\tmovl 0xc00(%%rsp),%%edx\n\t"
READER(sp_sp, STR(FLAG) "(%%rsp)", "", "movl " STR(DATA) "(%%rsp),%%edx\n\t")
READER(sp_copy, STR(FLAG) "(%%rsp)", "", COPY)
READER(reg_reg, STR(FLAG) "(%%r13)", "", "movl " STR(DATA) "(%%r13),%%edx\n\t")
READER(reg_copy, STR(FLAG) "(%%r13)", "", COPY)
READER(sp_reg, STR(FLAG) "(%%rsp)", "", "movl " STR(DATA) "(%%r13),%%edx\n\t")
READER(sp_fence_copy, STR(FLAG) "(%%rsp)", "mfence\n\t", COPY)
READER(sp_lock_copy, STR(FLAG) "(%%rsp)", "lock orl $0,-64(%%rsp)\n\t", COPY)

int main(int argc, char **argv) {
  static const struct { const char *name; long (*f)(int); } m[] = {
      {"flag (%rsp), data (%rsp)", sp_sp},
      {"flag (%rsp), data rep movsq (rayon)", sp_copy},
      {"flag (%r13), data (%r13)", reg_reg},
      {"flag (%r13), data rep movsq", reg_copy},
      {"flag (%rsp), data (%r13)", sp_reg},
      {"flag (%rsp), mfence, data rep movsq", sp_fence_copy},
      {"flag (%rsp), lock orl, data rep movsq", sp_lock_copy},
  };
  int n = argc > 1 ? atoi(argv[1]) : 2000000, status = 0;
  for (unsigned k = 0; k < sizeof m / sizeof *m; k++) {
    pthread_t t;
    go.v = 0, stop = 0;
    if (pthread_create(&t, 0, writer, 0)) return 2;
    long bad = m[k].f(n);
    stop = 1;
    pthread_join(t, 0);
    printf("stack: %-40s %8ld of %d wrong\n", m[k].name, bad, n);
    fflush(stdout);
    if (bad) status = 1;
  }
  return status;
}
