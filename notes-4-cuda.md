# CUDA programming | C with a few extra words that runs on NVIDIA GPUs. Weeks 14 and 15, and the notebook. | warp | 4

## c-what | What CUDA is | G22,23 C1,3

CUDA means **Compute Unified Device Architecture**.

>exam CUDA is a parallel computing platform and programming model developed by NVIDIA for general computing on graphical processing units (GPUs). With CUDA, developers can dramatically speed up applications by using the power of GPUs.

The **CUDA Toolkit** has everything you need. It has four parts:

1. GPU-accelerated **libraries**
2. a **compiler** (NVCC)
3. **development tools**, such as debuggers and profilers
4. the CUDA **runtime**

**CUDA C** extends normal C with very little new syntax. It lets you write programs for **heterogeneous** systems, which have both CPU cores and a massively parallel GPU. It is the most mature framework for massively parallel computing and is widely used in high performance computing.

CUDA is more than one language. The platform supports C++, Python, Fortran, OpenCL, OpenACC, OpenMP and more. It is really an **architecture**: a set of ideas for organizing and expressing massively parallel computation.

**A typical CUDA program in five points (slide 22):**

1. Write CPU code in C/C++ normally.
2. Declare and allocate GPU memory.
3. Specify the kernel code. It will run on the GPU.
4. Execute the kernel code on the GPU.
5. You can have different kernels in one program and call them from your code.

## c-opencl | OpenCL against CUDA | G24

**OpenCL** (Open Computing Language) is an **open, royalty-free standard** for parallel programming of heterogeneous systems. It works on supercomputers, cloud servers, personal computers, mobile devices and embedded platforms. It is used in creative tools, scientific and medical software, vision processing, and neural network training and inferencing.

| | OpenCL | CUDA |
|---|---|---|
| Owner | Open standard | NVIDIA |
| Runs on | NVIDIA, AMD and Intel GPUs. AMD, Intel and ARM CPUs. FPGAs. | **NVIDIA GPUs only** |
| Operating systems | Windows, Linux, macOS | The slide does not say |
| To change hardware | Same code | Rewrite the code in OpenCL or another language |
| Special NVIDIA hardware (tensor and ray-tracing cores) | No | Yes |
| Speed | As fast as CUDA **when properly optimized** and without the special cores | Fast |

The slide calls this a serious limitation of CUDA: you are locked to one company, and rewriting later wastes time.

## c-model | Host and device | G25-27 C16

**Heterogeneous programming model**

- The CPU is the **host**. It runs a normal program.
- The GPU is the **device**. It runs **kernels**.
- **The host launches kernels on the device.**

**One program for both.** Part of it runs on the CPU and part on the GPU. The compiler makes code for each.

**Memory.** The host and the device have **separate DRAM**. The CPU is "in charge": it allocates GPU memory and moves data from CPU to GPU, and from GPU to CPU.

| Part of the program | Runs on | Why |
|---|---|---|
| Sequential part | CPU | It is optimized for single-threaded performance |
| Compute-intensive part | Thousands of GPU cores | The work can be done in parallel |

You can write in C, C++, Fortran, Python and MATLAB. You show the parallelism with **a few basic keywords**.

**Steps of a CUDA program (slide 26):**

1. The CPU allocates GPU memory: `cudaMalloc`
2. The CPU copies data to the GPU: `cudaMemcpy`
3. The CPU launches the kernel. **Parallelism is expressed here.**
4. The CPU copies the results back: `cudaMemcpy`

Three more points on that slide: there is still a **computation/communication trade-off**, a GPU can **launch** many threads efficiently (1,000 or more), and it can **run** many threads in parallel.

**The big idea (slide 27):**

1. A kernel **looks like a serial program**. It says nothing about parallelism.
2. You write it as if it runs on **one** thread.
3. It really runs on **many** threads. The CPU says how many: hundreds, thousands or millions.
4. Each thread knows its **thread index**, so each can do a different part of the work.

**Hybrid model (week 15, slide 16).** The picture uses a GeForce 8800:

1. Copy the data from main memory to GPU memory.
2. The CPU instructs the GPU to start processing.
3. The GPU executes in parallel in each core.
4. Copy the result back to main memory.

The same slide lists the **execution flow**: launch → threads are assigned to blocks and grids → the SMs schedule warps → threads compute and access memory → results go back to the host.

## c-square | First full program: cuda-square.cu | G28-33

This program squares 64 numbers. The slides show it in pieces with line numbers. Here it is in the right order:

```
// ---- the kernel (lines 3 to 8) ----
__global__ void
square(float *d_out, float *d_in) {
  int idx = threadIdx.x;
  float f = d_in[idx];
  d_out[idx] = f * f;
}

// ---- main (from line 10) ----
int main(int argc, char **argv) {
  const int ARRAY_SIZE = 64;
  const int ARRAY_BYTES = ARRAY_SIZE * sizeof(float);

  // Declare and initialize CPU arrays.
  float h_in[ARRAY_SIZE];
  float h_out[ARRAY_SIZE];
  for (int i = 0; i < ARRAY_SIZE; i++) {
    h_in[i] = float(i);
  }

  // Declare and allocate GPU memory.
  float *d_in;
  float *d_out;
  cudaMalloc((void **)&d_in, ARRAY_BYTES);
  cudaMalloc((void **)&d_out, ARRAY_BYTES);

  // Copy array to GPU.
  cudaMemcpy(d_in, h_in, ARRAY_BYTES, cudaMemcpyHostToDevice);

  // Launch the kernel.
  square<<<1, ARRAY_SIZE>>>(d_out, d_in);

  // Copy results back from GPU.
  cudaMemcpy(h_out, d_out, ARRAY_BYTES, cudaMemcpyDeviceToHost);

  // Release GPU memory.
  cudaFree(d_in);
  cudaFree(d_out);
}
```

| Code | What it means |
|---|---|
| `__global__` | This function is a kernel. The two underscores on each side are called **dunder** (double underscore). |
| `h_` and `d_` | A naming habit: `h_` is host memory, `d_` is device memory |
| `ARRAY_BYTES` | The size in **bytes**: 64 × 4 = 256. The CUDA functions need bytes, not the number of elements. |
| `cudaMalloc((void **)&d_in, bytes)` | You pass the **address** of the pointer, so that the function can fill it |
| `cudaMemcpy(to, from, bytes, direction)` | **Destination first**, then source |
| `<<<1, ARRAY_SIZE>>>` | 1 block with 64 threads |
| `cudaFree` | Gives the device memory back |

The middle part has a name: **copy over → compute → copy back**. Then comes **clean up**.

**Follow thread 5:** idx = 5 → f = d_in[5] = 5.0 → d_out[5] = 25.0. All 64 threads do this at the same time, each with its own idx.

>warn Do not read `d_in[3]` in host code. `d_in` points to GPU memory, and the CPU cannot use it directly.

@lab program

## c-errors | Error handling | G33,34 C21

Every CUDA API function returns a flag that says if there was an error. Most errors come from **wrong argument values**. Programs should check it:

```
cudaError_t err = cudaMalloc((void **)&d_A, size);
if (err != cudaSuccess) {
  printf("%s in %s at line %d\n",
         cudaGetErrorString(err), __FILE__, __LINE__);
  exit(EXIT_FAILURE);
}
```

| Part | Meaning |
|---|---|
| `cudaError_t` | The type of the error code |
| `cudaSuccess` | No error |
| `cudaGetErrorString(err)` | Changes the code to text that people can read |
| `__FILE__`, `__LINE__` | The file name and the line number of the problem |

Now, if the system is **out of device memory**, the user gets a message. Usually you put this code in a **C macro**, so the program stays short. The book leaves out error checks in its examples only to save space.

## c-keywords | Function keywords, and SPMD against SIMD | G35 C22

**Figure 3.12:**

| Declaration | Executed on | Only callable from |
|---|---|---|
| `__device__ float DeviceFunc()` | device | device |
| `__global__ void KernelFunc()` | device | **host** |
| `__host__ float HostFunc()` | host | host |

- A kernel (`__global__`) must return **void**. It gives results through pointers.
- You can use `__host__` and `__device__` **together** on one function. The compiler then makes **two versions**: one for the host, and one for the device. This is useful for library functions that both sides need.
- A function with no keyword is a host function.

**SPMD is not the same as SIMD:**

| | SPMD | SIMD |
|---|---|---|
| Long name | Single Program, Multiple Data | Single Instruction, Multiple Data |
| What is the same | The **program** | The **instruction** |
| At the same moment | Units can be at **different** instructions | All units run the **same** instruction |

A CUDA kernel launch is **SPMD**. Inside one warp, threads run the same instruction together, and NVIDIA calls this **SIMT**.

## c-compile | How a CUDA program is compiled and run | G36,37 C13

**Compilation (Figure 3.2):**

```
        C program with CUDA extensions
                     |
                NVCC compiler
               /             \
         host code        device code (PTX)
             |                 |
   host C preprocessor,   device just-in-time
   compiler and linker        compiler
               \             /
      heterogeneous platform with CPUs, GPUs
```

1. **NVCC** separates host code and device code.
2. Host code is normal C. The host compiler and linker handle it. It runs as a normal CPU process.
3. Device code becomes **PTX** (Parallel Thread Execution) instructions.
4. The just-in-time compiler changes PTX into **SASS**, the binary code of the GPU that is really in the computer.

>ask Why two steps, PTX and then SASS? | PTX is general and works for many GPU generations. SASS fits only one architecture. So the same program can run on a new GPU without changing the source code.

**Execution (Figure 3.3).** CPU and GPU parts take turns:

```
CPU serial code
GPU parallel kernel:  KernelA<<< nBlk, nTid >>>(args);
CPU serial code
GPU parallel kernel:  KernelA<<< nBlk, nTid >>>(args);
```

Here `nBlk` is the number of blocks and `nTid` is the number of threads in each block.

**How GPU acceleration works (week 15, slide 13).** Only the compute-intensive functions go to the GPU. In the picture that is about **5% of the code**. The rest is sequential and stays on the CPU.

@lab compile

## c-threads | Grid, blocks and threads | G38-42 C8,23-27

When the host launches a kernel, the CUDA runtime makes a **grid** of threads. It has **two levels**:

- A grid is an array of **thread blocks** (short: blocks).
- Each block is a group of **threads**.

**Rules:**

- All blocks of a grid have the **same size**.
- A block can have up to **1,024 threads**.
- The **host code** chooses the number of threads in a block at launch. The same kernel can be launched with different numbers in other places.
- The block size should be a **multiple of 32**, for hardware efficiency, because a warp has 32 threads.

**Built-in variables:**

| Variable | Meaning | Same for all threads in a block? |
|---|---|---|
| `threadIdx.x` | Position of the thread inside its block. It starts at 0. | No |
| `blockIdx.x` | Number of the block in the grid | Yes |
| `blockDim.x` | Number of threads in a block | Yes, and the same in every block |

They come from **hardware registers**. The `.x` means that there can also be `.y` and `.z` for 2D and 3D data. The book writes a thread as thread(blockIdx.x, threadIdx.x).

**Why they are needed.** All threads run the same code. Each one needs a way to know who it is and which data to use. So each thread makes a **global index**:

```
int i = blockIdx.x * blockDim.x + threadIdx.x;
```

**Figure 3.10, with blockDim.x = 256:**

| Block | threadIdx.x | i covers |
|---|---|---|
| 0 | 0 to 255 | 0 to 255 |
| 1 | 0 to 255 | 256 to 511 |
| 2 | 0 to 255 | 512 to 767 |

The three blocks together cover 0 to 767 with no gap. So they do the first **768 iterations** of the original loop. With more blocks you can process longer vectors. For a vector of length n you need **n or more threads**.

**Example.** Block 2, thread 10: i = 2 × 256 + 10 = **522**.

**Private variables.** `i` is an automatic (local) variable. Every thread has **its own copy**. With 10,000 threads there are 10,000 versions of `i`. The other threads cannot see your value.

>warn Without `blockIdx.x * blockDim.x`, every block would work on elements 0 to 255 again and again, and the rest of the array would never be touched.

@lab grid

## c-vecadd | Vector addition, step by step | G43-47 C4,17-20,28-31

**Step 1: the CPU version (Figures 2.5 and 3.4)**

```
// Compute vector sum h_C = h_A + h_B
void vecAdd(float* h_A, float* h_B, float* h_C, int n) {
  for (int i = 0; i < n; i++)
    h_C[i] = h_A[i] + h_B[i];
}

int main() {
  // Memory allocation for h_A, h_B, and h_C
  // I/O to read h_A and h_B, N elements each
  vecAdd(h_A, h_B, h_C, N);
}
```

The slide asks: **which function can the GPU accelerate, and how?** The answer is `vecAdd`. Its loop does the same operation n times, and no iteration needs another one. So we **remove the loop** and give each iteration to one thread.

**Step 2: the plan (Figure 3.5)**

| Part | Work | Direction |
|---|---|---|
| Part 1 | Allocate device memory for A, B and C. Copy A and B to the device. | Host → Device |
| Part 2 | Launch the kernel. The device does the addition. | On the device |
| Part 3 | Copy C back. Free the device vectors. | Device → Host |

Figure 3.6 shows the same thing: **host memory** on one side, device **global memory** on the other, and copies between them.

**Step 3: the kernel (Figure 3.11)**

```
// Compute vector sum C = A + B
// Each thread performs one pair-wise addition
__global__ void vecAddKernel(float* A, float* B, float* C, int n) {
  int i = threadIdx.x + blockDim.x * blockIdx.x;
  if (i < n) C[i] = A[i] + B[i];
}
```

**Step 4: the host function (Figure 3.14, corrected)**

```
void vecAdd(float* A, float* B, float* C, int n) {
  int size = n * sizeof(float);
  float *d_A, *d_B, *d_C;

  cudaMalloc((void **)&d_A, size);
  cudaMemcpy(d_A, A, size, cudaMemcpyHostToDevice);
  cudaMalloc((void **)&d_B, size);
  cudaMemcpy(d_B, B, size, cudaMemcpyHostToDevice);
  cudaMalloc((void **)&d_C, size);

  vecAddKernel<<<ceil(n/256.0), 256>>>(d_A, d_B, d_C, n);

  cudaMemcpy(C, d_C, size, cudaMemcpyDeviceToHost);

  cudaFree(d_A); cudaFree(d_B); cudaFree(d_C);
}
```

C is not copied to the device, because it has no useful data yet. It is only allocated.

>warn Figure 3.14 on the slide has small mistakes: `ceil(n/2560)` must be `ceil(n/256.0)`, `&B_d` must be `&d_B`, and `d_Ad` must be `d_A`.

**Step 5: a complete program (week 15, slides 19 and 20)**

```
__global__ void vectorAdd(float *A, float *B, float *C, int N) {
  int idx = threadIdx.x + blockIdx.x * blockDim.x;
  if (idx < N) C[idx] = A[idx] + B[idx];
}

int main() {
  int N = 1024;
  size_t size = N * sizeof(float);
  float *h_A, *h_B, *h_C;
  float *d_A, *d_B, *d_C;
  h_A = (float *)malloc(size);
  h_B = (float *)malloc(size);
  h_C = (float *)malloc(size);
  cudaMalloc(&d_A, size);
  cudaMalloc(&d_B, size);
  cudaMalloc(&d_C, size);
  for (int i = 0; i < N; i++) { h_A[i] = i; h_B[i] = i; }
  cudaMemcpy(d_A, h_A, size, cudaMemcpyHostToDevice);
  cudaMemcpy(d_B, h_B, size, cudaMemcpyHostToDevice);
  int blockSize = 256, numBlocks = (N + blockSize - 1) / blockSize;
  vectorAdd<<<numBlocks, blockSize>>>(d_A, d_B, d_C, N);
  cudaMemcpy(h_C, d_C, size, cudaMemcpyDeviceToHost);
  for (int i = 0; i < 10; i++) printf("%f ", h_C[i]);
  cudaFree(d_A); cudaFree(d_B); cudaFree(d_C);
  free(h_A); free(h_B); free(h_C);
  return 0;
}
```

**Trace it:** N = 1,024, so numBlocks = (1024 + 255) / 256 = **4**. There are 4 × 256 = 1,024 threads. Both arrays hold the value i, so the output is 0, 2, 4, 6, 8, 10, 12, 14, 16, 18.

`malloc` and `free` are for host memory. `cudaMalloc` and `cudaFree` are for device memory. Do not mix them.

## c-count | How many blocks? The ceiling and the if test | G48,50,51 C32,34,35

```
vecAddKernel<<< ceil(n/256.0), 256 >>>(d_A, d_B, d_C, n);
                 |              |
        number of blocks    threads per block
```

**Why ceil?** We need enough threads for all elements, so we round **up**.

**Why 256.0 and not 256?** With two integers, C does integer division and drops the fraction. For n = 1,000: 1000/256 = 3, and `ceil(3)` is still 3. Then 232 elements are never added. With 256.0 the result is 3.9, and `ceil` gives **4**.

The integer version has the same result: `(n + 255) / 256`.

| n | Blocks | Threads launched | Threads with no work |
|---|---|---|---|
| 750 | 3 | 768 | 18 |
| 1,000 | 4 | 1,024 | 24 |
| 4,000 | 16 | 4,096 | 96 |
| 2,000,000 | 7,813 | 2,000,128 | 128 |

**Why `if (i < n)`?** Not every length is a multiple of the block size. The book's example has a vector of **100** elements and a block size of 32:

- We need 4 blocks, so 128 threads.
- The first 100 threads do the addition.
- The last **28 threads** in block 3 must do nothing.
- All threads run the same code, so each one tests its own `i` against n.

With this test, the kernel works for **any length**. Without it, the extra threads read and write outside the arrays.

**Order and scalability**

- Blocks work on different parts of the vector, so they can run in **any order**.
- A small GPU runs one or two blocks in parallel. A larger GPU runs 64 or 128.
- This is **scalability**: the same code is slower on a small GPU and faster on a large one, with no change.

@lab ceil

## c-cost | When is the GPU worth it? | G49 C33

Vector addition is only a teaching example. In practice it will probably be **slower** than sequential code, because of four extra costs:

1. allocating device memory
2. copying input data from host to device
3. copying output data from device to host
4. freeing device memory

**Why?** The kernel does very little computation for the amount of data. It does **one addition** for two inputs and one output.

**Real applications are different:**

- They do **much more work** for each piece of data, so the overhead is worthwhile.
- They **keep data in device memory** for many kernel calls. The overhead is shared by all of them. This is called **amortizing** the overhead.

>exam A task is suitable for a GPU when it has a lot of data parallelism, does a lot of computation relative to the data it moves, and can keep its data on the device across many kernel invocations.

**Example.** Copying takes 10 ms and the kernel takes 1 ms. One call costs 11 ms. If the data stays on the GPU for 100 calls, the total is 10 + 100 = 110 ms. That is only 1.1 ms for each call.

## c-notebook | The notebook, program by program | N

**0. Set-up in Google Colab**

```
!pip install nvcc4jupyter
%load_ext nvcc4jupyter
```

Then begin each code cell with `%%cuda`. The notebook compiles it with NVCC and runs it.

**1. Hello world**

```
__global__ void hello() {
  printf("Hello from thread %d! and block %d\n",
         threadIdx.x, blockIdx.x);
}
int main() {
  hello<<<2,4>>>();   // 2 blocks, 4 threads each
  cudaDeviceSynchronize();
  return 0;
}
```

The output has 2 × 4 = **8 lines**. In the notebook, block 1 printed first and then block 0. This proves that the **order of blocks is not fixed**.

`cudaDeviceSynchronize()` makes the CPU **wait** until the GPU has finished. A launch returns at once, so without it `main` could end before the lines are printed.

**2. Vector square.** It is the slide program with 1,024 numbers. It launches `square<<<1, 1024>>>`. One block is enough only because **1,024 is the maximum block size**. For 2,000 numbers you need more blocks, and the kernel must use the global index. The program prints "COMPLETED SUCCESSFULLY", but it does not check the numbers.

**3. Vector addition with the global index**

```
__global__ void vectoradd(float *a, float *b, float *c, int n) {
  int id = threadIdx.x + blockDim.x * blockIdx.x;
  if (id < n) { c[id] = a[id] + b[id]; }
}
// in main
int n = 256;
int thread_num = 256;
int blk_num = (n + thread_num - 1) / thread_num;   // = 1
vectoradd<<<blk_num, thread_num>>>(da, db, dc, n);
```

The input is random numbers from 0 to 1: `(float)rand() / (float)RAND_MAX`.

**4. The same program with managed memory**

```
cudaMallocManaged((void**)&da, size);
cudaMallocManaged((void**)&db, size);
cudaMallocManaged((void**)&dc, size);
// fill da and db directly on the CPU
vectoradd<<<blk_num, thread_num>>>(da, db, dc, n);
cudaDeviceSynchronize();   // missing in the notebook, add it
```

| | cudaMalloc | cudaMallocManaged |
|---|---|---|
| Who can use the pointer | Only the GPU | **Both CPU and GPU** |
| `cudaMemcpy` needed | Yes | **No** |
| Code | Longer | Simpler |
| Speed | Faster, you control the copies | Can be very slow, because data moves **when it is requested** |

>warn The managed program in the notebook has no `cudaDeviceSynchronize()` after the kernel. A `cudaMemcpy` would wait for the kernel, but here there is no copy. If the CPU reads `dc` at once, the result may be wrong.

# Exam revision | Compare, test yourself and practise. | angler | 5

## e-compare | Compare and contrast | X

Choose a pair and read both sides.

@lab compare

## e-numbers | Numbers to know | X

Tap a box to check yourself.

@lab numbers

## e-questions | Likely questions with model answers | X

These are my guesses from the slides. They are not from a real paper. Try to answer first, then open.

@qa

## e-map | Which slide is explained where | X

Every slide of the four decks is in this list. Tap a number to jump to its notes.

@map
