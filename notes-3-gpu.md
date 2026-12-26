# GPU architecture | Why thousands of small cores can beat a few big ones. Weeks 14 and 15. | whale | 3

## g-cpu | From one core to many cores | G1,2

**Single-core CPUs** are flexible and performant. They can run any kind of program well. But it became hard to squeeze more out of one core. There are three walls:

| Wall | Meaning |
|---|---|
| **Power wall** | A faster clock needs much more power and makes more heat. The CPU gets power hungry. |
| **Memory wall** | The CPU is much faster than memory, so it waits for data (memory-CPU speed disparity). |
| **ILP wall** | Instruction Level Parallelism has a limit. There are not enough independent instructions. |

>exam Power Wall + Memory Wall + ILP Wall = Brick Wall. This is why we stopped making one core more complex and started to put many cores on a chip.

**Instruction Level Parallelism (ILP)** means that one core works on several instructions at the same time. There are two ways:

- **Pipelining.** An instruction is cut into stages. While one instruction is in stage 2, the next is in stage 1, like a car factory.
- **Superscalar.** The core has several execution units, so it starts more than one instruction in one clock cycle.

**Multi-core CPUs.** Instead of adding complexity to a single core, we put more cores in the same area of silicon.

**Do we need more?** For some work, yes. So there are special processors:

| Short name | Full name | Good at |
|---|---|---|
| VPU | Vector Processing Unit | One operation on a whole vector |
| GPU | Graphics Processing Unit | Many parallel calculations |
| APU | **Associative** Processing Unit | Searching and computing inside memory |
| TPU | Tensor Processing Unit | Matrix math for AI |
| FPGA | Field Programmable Gate Array | Hardware that you can rewire |
| QPU | Quantum Processing Unit | Quantum computing |

>warn In this slide APU means **Associative** Processing Unit. In shops, AMD uses APU for a CPU and GPU on one chip. In the exam, write the slide's meaning.

## g-gpu | What a GPU is | G3,4,11

GPUs were first made to speed up **3D graphics**. With time they became more flexible and programmable. Two groups used this:

- Graphics programmers made more realistic scenes, with advanced **lighting and shadowing**.
- Other developers used the GPU for **high performance computing (HPC)**, **deep learning** and more.

Three properties to remember:

1. **More hardware for computation.** It has many cores. The slide shows a CPU with 4 cores and a GPU with hundreds.
2. **More power efficient.** More calculations for the same energy.
3. **Restricted programming model.** You must write code in a special way. It is not good for every program.

Slide 11 puts it in one picture: **CPU** is optimized for **serial tasks**, the **GPU accelerator** is optimized for **many parallel tasks**, and we use both together.

>note **Slide 3 is marked "Not part of syllabus".** For your interest, it shows how a 3D object becomes a picture: bus interface and front end → vertex processing → clipping → triangle setup and rasterization → occlusion culling → parameter interpolation → pixel shader with texture → pixel engines → 2D image on the screen. The frame buffer controller works beside all these steps.

## g-latency | Latency against throughput | G5,6

| | Latency | Throughput |
|---|---|---|
| Meaning | Time to complete **one task** | Tasks completed **per unit of time** |
| Goal | Make it small | Make it big |
| Metric | seconds | jobs/hour, pixels/second |
| Focus of | **CPU** | **GPU** |

**The post office example (slide 6).** Your goals and the post office's goals are different.

- You want to spend little time there. You optimize for **latency**.
- The post office wants to serve many customers in a day. It optimizes for **throughput**.

**Example with numbers.** A motorbike takes 1 person in 10 minutes. A bus takes 50 people in 30 minutes. For one person the motorbike is better, with latency 10 against 30 minutes. In one hour of one-way trips, the motorbike moves 6 people and the bus moves 100. The bus is like a GPU.

>exam The CPU is optimized for latency: it minimizes the elapsed time of one particular task. The GPU is optimized for throughput: it maximizes the total work done per unit of time.

@lab race

## g-types | Integrated and discrete GPUs | G7

| | Integrated GPU | Discrete GPU |
|---|---|---|
| Where | Built in together with the CPU | A separate card, also called a **dedicated graphics card** |
| Good points | Thinner and lighter systems, less power, lower cost, cooler, long battery life | Much more processing power |
| Bad points | Less power for heavy work | More energy, more heat, usually needs its own cooling |
| Use | Most computers. Most GPUs on the market are integrated. | Resource-intensive applications with high performance demands |
| Example | Intel Graphics Technology, Iris Plus, Iris Xe | The NVIDIA cards in this course |

The source of this slide is Intel's page "What is a GPU?".

## g-compare | CPU against GPU inside the chip | G8 C2

| CPU | GPU |
|---|---|
| **Low** compute density | **High** compute density |
| **Complex** control logic | Simple control. High computations per memory access |
| **Large caches** (L1, L2 and more) | Small caches |
| Optimized for **serial** operations | Built for **parallel** operations |
| Few execution units (ALUs), higher clock speed | Many execution units. Graphics is the best known case of parallelism. |
| **Shallow** pipelines, under 30 stages | **Deep** pipelines, hundreds of stages |
| **Low** latency tolerance | **High** latency tolerance |
| Newer CPUs have more parallelism | Newer GPUs have better flow control (more like a CPU), **scatter/gather memory access**, and no one-way pipelines anymore |

**Latency tolerance** means how well the chip can live with slow memory. A CPU core must wait. A GPU switches to other threads.

**Scatter/gather** means that a thread can read from many addresses (gather) and write to many addresses (scatter).

**Where the chip space goes.** In a CPU, most space is for control and cache. In a GPU, most space is for ALUs.

**The whole system (week 15, slide 2):**

```
 CPU                                       GPU
 +--------------------+                    +---------------------------+
 | core: ALU, control,|                    | SM: small control, L1,    |
 |       L1 cache     |                    |     many ALUs             |
 | ... 4 cores        | <- PCI-Express ->  | ... many SMs              |
 | L2 and L3 cache    |                    | L2 cache                  |
 +---------+----------+                    +------------+--------------+
           |                                            |
         DRAM            <- PCI-Express ->            DRAM
     (host memory)                              (device memory)
```

- The CPU and the GPU have **separate DRAM**.
- **PCI-Express** joins them. It is slow compared with the memory inside each side. That is why copying data costs so much.
- Each GPU row is a **Streaming Multiprocessor (SM)**. One small control unit serves many ALUs.

## g-dp | How the GPU raises throughput: data parallelism | G9,10

**Figure 3.1: vector addition.** Vector C is the sum of A and B:

```
A[0]  A[1]  A[2]  A[3] ... A[N-1]
 +     +     +     +         +
B[0]  B[1]  B[2]  B[3] ... B[N-1]
 =     =     =     =         =
C[0]  C[1]  C[2]  C[3] ... C[N-1]
```

C[0] does not need C[1]. Every addition is **independent**, so all N additions can run at the same time. This is **data parallelism**: the same operation on different data.

| | Task parallelism | Data parallelism |
|---|---|---|
| What runs together | **Different tasks** | **Same operation, different data** |
| Comes from | Task decomposition of the application | Large data sets |
| Example | One vector addition and one matrix-vector multiplication, if they are independent | Adding a million pairs of numbers |
| Grows with | The number of independent tasks | The size of the data |

A large application has more independent tasks. The slide's example is a **molecular dynamics simulator**. Its tasks are vibrational forces, rotational forces, neighbour identification for non-bonding forces, the non-bonding forces, velocity and position, and other physical properties.

>exam Data parallelism is the main source of scalability for parallel programs. With large data sets there is enough data parallelism to use massively parallel processors, and performance grows with each new generation of hardware. Task parallelism is also important, and in CUDA it is used through streams.

## g-a100 | NVIDIA Tesla A100 | G12,13

| Fact | Value |
|---|---|
| Announced and released | 14 May 2020 |
| Architecture | **Ampere** |
| Technology | 7 nm |
| Transistors | **54 billion** |
| FP32 performance | 19.5 teraflops |
| CUDA cores | **6,912** |
| Graphics memory | 40 GB |
| Memory bandwidth | 1.6 TB/s |
| 80 GB model | Announced November 2020, with 2.0 TB/s |

*Teraflop* means a trillion floating point operations in one second.

**Check with the SM table:** 6,912 cores ÷ 64 FP32 cores in each SM = **108 SMs**.

## g-stack | The NVIDIA software and hardware stack | G14

This table shows what stands on top of the hardware. From top to bottom:

**1. Libraries and middleware**

| Library | Used for |
|---|---|
| cuDNN, TensorRT | Deep learning |
| cuFFT, cuBLAS, cuRAND, cuSPARSE | Fourier transform, linear algebra, random numbers, sparse matrices |
| CULA, MAGMA | Linear algebra |
| Thrust, NPP | C++ algorithms, image and signal processing |
| VSIPL, SVM, OpenCurrent | Signal processing, machine learning, equations |
| PhysX, OptiX, iRay | Physics, ray tracing, rendering |
| MATLAB, Mathematica | Math programs |

**2. Programming languages:** C, C++, Fortran, Java, Python wrappers, DirectCompute, and directives such as OpenACC.

**3. CUDA-enabled GPUs:**

| Architecture | Compute capability | Embedded | Desktop and laptop | Workstation | Data centre |
|---|---|---|---|---|---|
| **Ampere** | 8.x | | | | Tesla A |
| **Turing** | 7.x | | GeForce 2000 | Quadro RTX | Tesla T |
| **Volta** | 7.x | DRIVE / Jetson AGX Xavier | | Quadro GV | Tesla V |
| **Pascal** | 6.x | Tegra X2 | GeForce 1000 | Quadro P | Tesla P |

**Compute capability** is a version number. It tells which features the hardware has.

## g-sm | Inside the GPU: Streaming Multiprocessors | G15-18 C9

**The whole chip (slide 15)** has these parts:

- many **SMs** (16 in the picture)
- one **L2 cache** in the middle, shared by all SMs
- **DRAM** on both sides
- the **Host Interface**, which talks to the CPU
- the **Giga Thread** engine, which gives thread blocks to the SMs

**One SM contains (slide 18):**

| Part | Job |
|---|---|
| **CUDA cores** | Small units for scalar calculations |
| **Special Function Units (SFUs)** | Sine, cosine and other transcendental functions |
| **Registers** | Private storage of each thread |
| **Shared memory** | Fast memory for one block. You control it in your code. |

**A100 SM resources (slide 17):**

| Value | What it is |
|---|---|
| 2,048 | Maximum threads per SM |
| 32 | Maximum blocks per SM |
| 65,536 | Registers per SM |
| 160 KB | Shared memory per SM, at most |
| 32 | Threads per warp |
| 4 | Warps active at the same time |
| 64 | FP32 cores per SM |
| 32 | FP64 cores per SM |
| 192 KB | Maximum L1 cache size |
| 90 GB/s | Load bandwidth per SM |
| 1,410 MHz | GPU boost clock |

**Three quick checks:**

- 2,048 threads ÷ 32 = **64 warps** can wait in one SM. Only 4 run at one moment.
- 65,536 registers × 4 bytes = **256 KB**. This is the register size on slide 16.
- 65,536 registers ÷ 2,048 threads = **32 registers** for each thread when the SM is full.

>warn The SM drawing on slide 17 (32 cores, 64 KB shared memory, 32,768 registers) is an **older GPU**. The black table beside it is the A100. Do not mix the numbers.

## g-memory | The memory hierarchy | G16,18,21 C9,11

From fastest to slowest:

| Memory | Who can use it | Speed | A100 size |
|---|---|---|---|
| **Registers** | One thread only | Fastest | 256 KB per SM |
| **Shared memory / L1** | All threads in one block | Very fast, on the chip | 192 KB per SM |
| **Read-only memory** (constant, texture) | All threads, only for reading | Fast when cached | On the chip of each SM |
| **L2 cache** | All SMs | Medium | 40 MB |
| **Global memory** (DRAM) | All threads in all blocks | **Slowest**, high latency | 40 GB |

Three points from the slides:

- **L1** is controlled by the **hardware**. **Shared memory** is controlled by **you**.
- L2 stores data of both global and local memory.
- Texture and constant memory are special read-only areas for certain access patterns.

**How to make code fast (week 15, slide 11):**

- **Coalesced access.** Adjacent threads read adjacent memory locations. The hardware then joins many small reads into a few large ones.
- **Use shared memory.** Copy data there once and use it many times, so you go to global memory less often.

```
good:  thread 0 reads a[0], thread 1 reads a[1], thread 2 reads a[2] ...
bad:   thread 0 reads a[0], thread 1 reads a[1000], thread 2 reads a[2000] ...
```

@lab mem

## g-map | Which software part runs on which hardware part | G19,20 C5,6

| Software | What it is | Executed by |
|---|---|---|
| **Thread** | A single execution unit | **CUDA core** |
| **Warp** | 32 threads in lockstep | A group of cores in the SM |
| **Thread block** | A group of threads | **Streaming Multiprocessor** |
| **Kernel grid** | All blocks of one kernel | **The complete GPU** |

**Slide 20 in words.** The host launches Kernel 0. On the device it becomes Grid 0, with 16 blocks (Block 0 to Block 15). Block 13 is opened to show 64 threads:

- **Warp 0** = threads 0 to 31
- **Warp 1** = threads 32 to 63

So **number of warps = threads per block ÷ 32**, rounded up. A block of 256 threads has 8 warps. A block of 100 threads has 4 warps, and the last one is partly empty.

## g-warp | How warps run: SIMT, divergence and latency hiding | C5,7,10,12

**SIMT** means **Single Instruction, Multiple Threads**. All threads in a warp execute the **same instruction at the same time**, but on **different data**. This is called lockstep.

**Scheduling.** Each SM schedules its warps independently.

**Latency hiding.** If one warp stalls, for example because it waits for memory, the SM runs another warp that is ready. So the SM is always busy. This is why a GPU wants many more threads than cores.

**Thread divergence.** Look at this code:

```
if (x[i] > 0)
    y[i] = a(x[i]);     // some threads go here
else
    y[i] = b(x[i]);     // the others go here
```

If the threads of one warp take different paths, the warp must **serialize**: first it runs the `if` part while the others wait, then the `else` part. The time is the **sum of both paths**. Different paths in **different** warps cost nothing extra.

**Concurrent execution.**

- A GPU can run **several kernels** at the same time.
- With **streams**, data transfers can overlap with computation.

>exam If threads in a warp diverge because of a conditional statement, the warp serializes execution and runs each path one after the other. This reduces efficiency.

@lab warp

## g-tensor | Tensor cores for AI | C14

- NVIDIA calls them **Tensor Cores**. AMD calls them **Matrix Cores**.
- NVIDIA GPUs have them since **Volta**.
- They compute **D = A × B + C** in a **single clock cycle**.
- The operation is called **MMA** (matrix multiply-accumulate).

| Matrix | Size |
|---|---|
| A | m × k |
| B | k × n |
| C and D | m × n |

So the ability of a core is written as **m × n × k**. The A100 with FP16 numbers does **8 × 4 × 8**, and there are **4 tensor cores in each SM**. One such operation does 8 × 4 × 8 = 256 multiply-add steps.

They work in **mixed precision**: they multiply with small numbers and add with bigger ones. This gives extremely high throughput for **training and inference** of AI models.

## g-floats | Number formats: FP32, TF32, FP16 and BF16 | C15

A floating point number has three parts: a **sign**, an **exponent** (it gives the **range**) and a **mantissa** (it gives the **precision**).

| Format | Sign | Exponent | Mantissa | Total bits |
|---|---|---|---|---|
| **FP32** | 1 | 8 | 23 | 32 |
| **TF32** | 1 | 8 | 10 | 19 used |
| **FP16** | 1 | 5 | 10 | 16 |
| **BF16** | 1 | 8 | 7 | 16 |

- **TF32** (TensorFloat-32) has the **range of FP32** (8 bits) and the **precision of FP16** (10 bits).
- **BF16** has the range of FP32, but less precision than FP16.

**How the A100 uses TF32:**

1. Two FP32 matrices come in.
2. They are changed to TF32 and multiplied.
3. The results are added up (accumulated) in FP32.
4. An FP32 matrix goes out.

Input and output stay FP32, so it is easy to use in deep learning and HPC programs, and frameworks become faster automatically.

@lab floats
