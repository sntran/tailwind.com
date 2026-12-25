/* The calls of a Rust staticlib (target *-unknown-linux-musl) to the C
 * library, translated for Cosmopolitan.
 *
 * The std of Rust for musl has the numbers of Linux in its code: the
 * clocks, the flags of open() and mmap(), the keys of getauxval(), and the
 * futex as a system call. Cosmopolitan sets most of these values for each
 * system at run time, and has no system call futex outside Linux. Since
 * 5.1.0, its error numbers are the ones of Linux on each system. The
 * pthread_attr_t of musl has 56 bytes, and that of Cosmopolitan 64.
 *
 * objcopy --redefine-sym gives each call below its tw_rs_ name in the
 * objects of the Rust archive. The other calls go to Cosmopolitan as they
 * are. */
#include <cosmo.h>
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <sched.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <sys/auxv.h>
#include <sys/ioctl.h>
#include <termios.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <sys/random.h>
#include <time.h>
#include <unistd.h>

/* The text of an error. On Linux targets, std calls __xpg_strerror_r(),
 * the strerror_r() of XSI: it gives 0, or an error number. The
 * __xpg_strerror_r() of Cosmopolitan gives the buffer (a char *), and std
 * read the low 32 bits of its address as the result. When bit 31 of the
 * address was set, the result was negative, and std stopped with the
 * panic "strerror_r failure" (on Windows on ARM64, the stack of a thread
 * was at such an address). */
int tw_rs___xpg_strerror_r(int e, char *buf, size_t size) {
  return strerror_r(e, buf, size);
}

/* The clocks of Linux. */
static int host_clock(int linux) {
  switch (linux) {
    case 0: return CLOCK_REALTIME;
    case 1: return CLOCK_MONOTONIC;
    case 2: return CLOCK_PROCESS_CPUTIME_ID;
    case 3: return CLOCK_THREAD_CPUTIME_ID;
    case 4: return CLOCK_MONOTONIC_RAW;
    case 5: return CLOCK_REALTIME_COARSE;
    case 6: return CLOCK_MONOTONIC_COARSE;
    case 7: return CLOCK_BOOTTIME;
    default: return -1;
  }
}

int tw_rs_clock_gettime(int clock, struct timespec *ts) {
  int c = host_clock(clock);
  if (c == -1) return errno = EINVAL, -1;
  return clock_gettime(c, ts);
}

int tw_rs_clock_nanosleep(int clock, int flags, const struct timespec *t, struct timespec *rem) {
  int c = host_clock(clock);
  if (c == -1) return 22;
  int r = clock_nanosleep(c, flags, t, rem); /* TIMER_ABSTIME is 1 everywhere */
  return r;
}

/* syscall(): the futex and getrandom on each system, else Linux only. */
#ifdef __x86_64__
#define SYS_FUTEX 202
#define SYS_GETRANDOM 318
#else
#define SYS_FUTEX 98
#define SYS_GETRANDOM 278
#endif

long tw_rs_syscall(long n, long a, long b, long c, long d, long e, long f) {
  if (n == SYS_FUTEX) {
    int op = b & ~128; /* FUTEX_PRIVATE_FLAG */
    if (op == 0 || op == 9) { /* FUTEX_WAIT, FUTEX_WAIT_BITSET (absolute, monotonic) */
      struct timespec abs, *t = (struct timespec *)d;
      if (t && op == 0) { /* FUTEX_WAIT has a relative time */
        clock_gettime(CLOCK_MONOTONIC, &abs);
        abs.tv_sec += t->tv_sec;
        abs.tv_nsec += t->tv_nsec;
        if (abs.tv_nsec >= 1000000000) abs.tv_sec++, abs.tv_nsec -= 1000000000;
        t = &abs;
      }
      int r = cosmo_futex_wait((_Atomic(int) *)a, (int)c, 0, CLOCK_MONOTONIC, t);
      if (r < 0) return errno = -r, -1;
      return 0;
    }
    if (op == 1) { /* FUTEX_WAKE */
      int r = cosmo_futex_wake((_Atomic(int) *)a, (int)c, 0);
      return r < 0 ? 0 : r;
    }
    return errno = ENOSYS, -1;
  }
  if (n == SYS_GETRANDOM) {
    return getrandom((void *)a, (size_t)b, 0);
  }
  /* Each other system call fails with ENOSYS, also on Linux: the syscall()
   * of Cosmopolitan does not take the numbers of Linux aarch64. std then
   * takes its fallback, for example fstat() for statx. */
  (void)e, (void)f;
  return errno = ENOSYS, -1;
}

/* pthread_attr_t: Rust gives 56 bytes. They keep a pointer to the
 * pthread_attr_t of Cosmopolitan (64 bytes). */
struct boxed_attr { uint64_t magic; pthread_attr_t *real; };
#define BOXED 0x6265616d61747472ull /* "beamattr" */

static pthread_attr_t *unbox(void *attr) {
  struct boxed_attr *b = attr;
  return b && b->magic == BOXED ? b->real : NULL;
}

int tw_rs_pthread_attr_init(void *attr) {
  struct boxed_attr *b = attr;
  pthread_attr_t *real = malloc(sizeof(pthread_attr_t));
  if (!real) return 12;
  int r = pthread_attr_init(real);
  if (r) return free(real), r;
  b->magic = BOXED;
  b->real = real;
  return 0;
}

int tw_rs_pthread_attr_destroy(void *attr) {
  pthread_attr_t *real = unbox(attr);
  if (!real) return 22;
  pthread_attr_destroy(real);
  free(real);
  ((struct boxed_attr *)attr)->magic = 0;
  return 0;
}

int tw_rs_pthread_attr_setstacksize(void *attr, size_t size) {
  pthread_attr_t *real = unbox(attr);
  return real ? pthread_attr_setstacksize(real, size) : 22;
}

int tw_rs_pthread_attr_getstack(void *attr, void **addr, size_t *size) {
  pthread_attr_t *real = unbox(attr);
  return real ? pthread_attr_getstack(real, addr, size) : 22;
}

int tw_rs_pthread_attr_getguardsize(void *attr, size_t *size) {
  pthread_attr_t *real = unbox(attr);
  return real ? pthread_attr_getguardsize(real, size) : 22;
}

int tw_rs_pthread_getattr_np(pthread_t thread, void *attr) {
  int r = tw_rs_pthread_attr_init(attr);
  if (r) return r;
  return pthread_getattr_np(thread, unbox(attr));
}

int tw_rs_pthread_create(pthread_t *t, void *attr, void *(*fn)(void *), void *arg) {
  return pthread_create(t, attr ? unbox(attr) : NULL, fn, arg);
}

/* open() and openat(): the flags of Linux. */
static int host_oflags(int f) {
  int r = f & 3; /* O_RDONLY, O_WRONLY, O_RDWR */
  if (f & 0x40) r |= O_CREAT;
  if (f & 0x80) r |= O_EXCL;
  if (f & 0x200) r |= O_TRUNC;
  if (f & 0x400) r |= O_APPEND;
  if (f & 0x800) r |= O_NONBLOCK;
  if (f & 0x10000) r |= O_DIRECTORY;
  if (f & 0x20000) r |= O_NOFOLLOW;
  if (f & 0x80000) r |= O_CLOEXEC;
  return r;
}

int tw_rs_open(const char *path, int flags, ...) {
  va_list va;
  va_start(va, flags);
  unsigned mode = va_arg(va, unsigned);
  va_end(va);
  return open(path, host_oflags(flags), mode);
}

int tw_rs_openat(int dir, const char *path, int flags, ...) {
  va_list va;
  va_start(va, flags);
  unsigned mode = va_arg(va, unsigned);
  va_end(va);
  return openat(dir == -100 ? AT_FDCWD : dir, path, host_oflags(flags), mode);
}

/* mmap(): the flags of Linux. PROT_* are the same everywhere. */
void *tw_rs_mmap(void *addr, size_t len, int prot, int flags, int fd, long off) {
  int f = 0;
  if (flags & 0x01) f |= MAP_SHARED;
  if (flags & 0x02) f |= MAP_PRIVATE;
  if (flags & 0x10) f |= MAP_FIXED;
  if (flags & 0x20) f |= MAP_ANONYMOUS;
  if (flags & 0x4000) f |= MAP_NORESERVE;
  /* MAP_STACK (0x20000) is a hint: Cosmopolitan has none. */
  return mmap(addr, len, prot, f, fd, off);
}

/* getauxval(): the keys of Linux. */
unsigned long tw_rs_getauxval(unsigned long key) {
  switch (key) {
    case 6: return getauxval(AT_PAGESZ);
    case 16: return getauxval(AT_HWCAP);
    case 26: return getauxval(AT_HWCAP2);
    default: return 0;
  }
}

/* sched_getaffinity(): the cpu_set_t of musl differs. A failure makes Rust
 * take the number of CPUs from sysconf(), whose keys are the same. */
int tw_rs_sched_getaffinity(int pid, size_t size, void *set) {
  (void)pid, (void)size, (void)set;
  return errno = ENOSYS, -1;
}

/* struct stat: on x86_64, the layout of musl is the layout of Cosmopolitan
 * (144 bytes, the same fields up to st_ctim). On aarch64, musl has the
 * generic layout of Linux (128 bytes). */
#ifdef __aarch64__
struct musl_stat {
  uint64_t st_dev, st_ino;
  uint32_t st_mode, st_nlink, st_uid, st_gid;
  uint64_t st_rdev, pad1;
  int64_t st_size;
  int32_t st_blksize, pad2;
  int64_t st_blocks;
  struct timespec st_atim, st_mtim, st_ctim;
  uint32_t unused[2];
};
_Static_assert(sizeof(struct musl_stat) == 128, "the struct stat of musl aarch64");
#else
struct musl_stat {
  uint64_t st_dev, st_ino, st_nlink;
  uint32_t st_mode, st_uid, st_gid, pad0;
  uint64_t st_rdev;
  int64_t st_size, st_blksize, st_blocks;
  struct timespec st_atim, st_mtim, st_ctim;
  int64_t unused[3];
};
_Static_assert(sizeof(struct musl_stat) == 144, "the struct stat of musl x86_64");
#endif

static int musl_stat(int r, const struct stat *h, struct musl_stat *m) {
  if (r) return -1;
  memset(m, 0, sizeof(*m));
  m->st_dev = h->st_dev;
  m->st_ino = h->st_ino;
  m->st_nlink = h->st_nlink;
  m->st_mode = h->st_mode; /* the S_IF* bits are the same everywhere */
  m->st_uid = h->st_uid;
  m->st_gid = h->st_gid;
  m->st_rdev = h->st_rdev;
  m->st_size = h->st_size;
  m->st_blksize = h->st_blksize;
  m->st_blocks = h->st_blocks;
  m->st_atim = h->st_atim;
  m->st_mtim = h->st_mtim;
  m->st_ctim = h->st_ctim;
  return 0;
}

int tw_rs_fstat(int fd, struct musl_stat *m) {
  struct stat h;
  return musl_stat(fstat(fd, &h), &h, m);
}

int tw_rs_stat(const char *path, struct musl_stat *m) {
  struct stat h;
  return musl_stat(stat(path, &h), &h, m);
}

int tw_rs_lstat(const char *path, struct musl_stat *m) {
  struct stat h;
  return musl_stat(lstat(path, &h), &h, m);
}

int tw_rs_fstatat(int dir, const char *path, struct musl_stat *m, int flags) {
  struct stat h;
  int f = 0;
  if (flags & 0x100) f |= AT_SYMLINK_NOFOLLOW;
  if ((flags & 0x1000) && !*path) return tw_rs_fstat(dir, m); /* AT_EMPTY_PATH */
  return musl_stat(fstatat(dir == -100 ? AT_FDCWD : dir, path, &h, f), &h, m);
}

/* The width of the terminal of fd, for the help text and the error box
 * (`columns` of a stream of Node.js). 0: not a terminal. TIOCGWINSZ has a
 * value for each system, and Cosmopolitan reads the console on Windows.
 *
 * TW_NO_TERMINAL: the NIF objects (scripts/nif.sh). A run of the NIF has
 * no terminal, and TIOCGWINSZ of Cosmopolitan is a variable that
 * beam.com does not give to a NIF object. */
int tw_terminal_columns(int fd) {
#ifdef TW_NO_TERMINAL
  (void)fd;
  return 0;
#else
  struct winsize ws;
  if (ioctl(fd, TIOCGWINSZ, &ws) == -1) return 0;
  return ws.ws_col;
#endif
}
