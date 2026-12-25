/* Changes to the question bank: off-topic prompts out, new prompts from the slides and papers in, new level names, spelling repair. */
{
const out = ['x-pow', 'h-dfs', 'h-spec', 'm-related', 'm-log', 'g-units', 'g-fmt', 'g-cpu', 'g-nv', 'c-ocl', 'c-lib', 'g-a100', 'm-num'];
for (let i = BANK.length; i--;) if (out.includes(BANK[i].id)) BANK.splice(i, 1);

P('h-read', 'hdfs', 'Name something that happens when a client reads a file from HDFS.', 'hdfs-write', `
10|Asks the NameNode for block locations|ask namenode;contact namenode;get block locations;+namenode location;+block location;+asks namenode|The client first asks which DataNodes hold each block.
10|Reads the data from a DataNode|read from datanode;gets data from datanode;+read datanode;+data datanode|File data comes straight from the DataNodes.
15|Picks the closest replica|nearest replica;nearest datanode;closest datanode;closest copy;+closest;+nearest|The list is sorted by distance from the reader.
30|Goes to the next block|read next block;next block;+next block|After one block it moves to the DataNode that holds the next one.
30|Tries another replica if one fails|try next replica;another replica;+another replica;+next replica;+replica fail|A dead node or a bad copy only costs one more try.
30|Opens the file|open;open file;+open file|The read starts with open().
60|Checks the checksum|checksum;verify checksum;checksums;+checksum|The client compares the data with the stored checksums.
60|Skips the NameNode for the data itself|namenode not in data path;direct transfer;+directly;+without namenode|The NameNode gives locations only, so it is not a bottleneck.
85|Reports a corrupt replica|report corruption;tell namenode about corrupt block;+report corrupt;+corrupt replica;+corrupt block|The NameNode then makes a good copy.
100|Asks a replica for the latest length|latest length;+latest length;+current length|Needed when the file is still being written.`);
P('h-place', 'hdfs', 'Name a rule or a reason in HDFS block placement.', 'hdfs-racks', `
10|Three copies of each block|3 copies;three replicas;3 replicas;replication factor 3;+three;+3 replica|The default replication factor.
10|First copy on the writer's node|first replica on local node;writer node;local node;+first writer;+first local;+first replica|Writing locally costs no network.
15|Copies on two racks|different racks;another rack;two racks;+different rack;+other rack;+another rack;+two rack|The second and third copies go to another rack.
15|Survives a rack failure|rack failure;switch failure;+rack fail;+switch fail;+survive rack|One broken switch cannot remove every copy.
30|One replica per DataNode|no datanode has more than one replica;one copy per node;+one per node;+one per datanode;+same node|Two copies on one node would die together.
30|At most two replicas in a rack|two per rack;max two per rack;+two per rack;+2 per rack|If there are enough racks.
30|Less traffic between racks|reduce inter rack traffic;less network traffic;+rack traffic;+network traffic;+write cost|Only one copy of the data crosses the racks.
60|Rack awareness|rack aware;+rack aware|The NameNode knows the rack of every DataNode.
60|Network distance|distance;topology;+distance;+topology;+closer|Bandwidth is guessed from the distance in the network tree.
85|Disk use is ignored|does not look at disk usage;+disk usage;+disk utilization;+disk space;+how full|That is why the balancer exists.
100|Pipeline ordered by distance from the first replica|+pipeline order;+pipeline proximity;+pipeline distance|The chain of nodes is sorted to keep hops short.`);
P('h-ckpt', 'hdfs', 'Name a fact about the HDFS image, checkpoint or journal.', 'hdfs-recovery', `
10|The image is kept in RAM|image in memory;in ram;in memory;+ram;+memory|That makes metadata access fast.
10|The checkpoint is a saved copy on disk|saved on disk;checkpoint on disk;copy of image;+checkpoint disk;+copy image;+saved image|It is the image written to the local file system.
15|The journal logs every change|log of changes;journal is a log;edit log;write ahead log;+log change;+log|Each change is written before the client hears "done".
15|The CheckpointNode merges them|checkpointnode;checkpoint node;+merge;+combine checkpoint|It downloads both, merges them and sends back a new checkpoint.
30|The BackupNode stays in sync|backupnode;backup node;+backup sync;+backup memory|It holds the image in its own memory.
30|The journal is replayed at restart|replay journal;replayed at startup;+replay;+restart;+startup|Checkpoint plus journal gives the latest state.
60|Block locations are not saved|locations not in checkpoint;+block location;+location not|They come back with the block reports.
60|Copies in several directories|multiple directories;several storage directories;remote server;nfs;+several director;+multiple director;+nfs|One should be on a remote server.
85|The checkpoint is never edited|never changed;replaced as a whole;+never change;+replace;+never edit|The NameNode only replaces it as a whole.
85|A new checkpoint every day|daily checkpoint;+once day;+daily;+every day|A week of journal can take an hour to replay.
100|Many changes are saved in one flush|batching;group commit;flush and sync together;+batch;+one flush|One thread saves the waiting changes of all the others.`);
P('m-fault', 'mr', 'Name something that happens when a machine fails in MapReduce.', 'mr-fault', `
10|The task runs again on another worker|re-execution;reexecute;rerun task;run again;+again;+another worker;+reexecut;+rerun;+restart task|Re-execution is the main answer to failure.
10|The master pings workers to find out|ping;master pings;+ping;+no response;+heartbeat|No reply for some time means the worker is dead.
15|The worker is marked as failed|marked failed;mark as dead;+mark fail;+mark dead|The master stops giving it work.
15|Finished map tasks are done again|completed map tasks rerun;+completed map;+finished map|Their output was on the dead machine's local disk.
30|Finished reduce tasks are kept|completed reduce not rerun;+completed reduce;+finished reduce;+reduce not|Their output is already in the global file system.
30|Tasks go back to idle|reset to idle;idle state;+idle;+reschedul|Idle tasks can be given to any worker.
30|The job stops if the master fails|master failure aborts;+master fail;+abort;+single master|There is one master, so the paper simply aborts.
60|Reducers are told to read from the new worker|reduce workers notified;+reduce notif;+reducer told;+read new worker|Those that have not read the old output yet switch over.
60|The master can restart from a checkpoint|master checkpoint;+master checkpoint;+checkpoint|The paper says this is easy to add.
85|Output appears by an atomic rename|atomic rename;atomic commit;+atomic;+rename|A half-written file is never seen.
100|A second completion message is ignored|ignore duplicate completion;+duplicate;+completion ignore;+second message|The master already knows the task is done.`);
P('m-mapside', 'mr', 'Name something that happens on the map side of the shuffle.', 'mr-shuffle', `
10|Output goes to a memory buffer|buffer;memory buffer;in memory buffer;+buffer|Writing every pair to disk would be slow.
10|The buffer is spilled to disk|spill;spill to disk;spilling;+spill;+written disk;+write disk|When the buffer fills up, it goes to local disk.
15|Output is split into partitions|partition;partitioning;partitions;+partition|One partition for each reducer.
15|Records are sorted by key|sort;sorting;sorted;+sort|Sorting happens inside each partition.
30|The combiner runs|combiner;combine;combining;+combiner;+combine|It shrinks the data before it is sent.
30|Spill files are merged|merge;merging;merge spills;+merge|The end result is one sorted file.
60|Output is compressed|compression;compress;+compress|Possible, but off by default.
60|Reducers fetch the file over HTTP|http;served over http;+http;+fetch|Each reducer takes only its partition.
85|A background thread does the spilling|background thread;+background;+thread|Map can go on writing in the meantime.`);
P('m-write', 'mr', 'Name something you write or set to run a MapReduce job.', 'mr-wordcount', `
10|Map function|map;mapper;mapper class;+map function|Turns each input pair into intermediate pairs.
10|Reduce function|reduce;reducer;reducer class;+reduce function|Merges all values of one key.
15|Input files|input;input path;+input file;+input path|What to read.
15|Output files|output;output path;output directory;+output file;+output path|Where the result goes.
30|Number of reduce tasks|number of reducers;r;num tasks;+number reduc;+how many reduc|You choose R. M follows from the input size.
30|Combiner|combiner class;combiner function;+combiner|Optional. Adds up results inside each mapper.
60|Partitioning function|partitioner;partition function;+partition|The default is hash(key) mod R.
60|Input format|input type;reader;record reader;+format;+reader|For example text, where each line is a record.
85|Number of machines|machines;set machines;+machine|A tuning option in the paper's example.
85|MapReduceSpecification object|specification;spec;mapreduce specification;+specification|The object that holds all these settings.
100|Memory limit for each task|megabytes;set map megabytes;+megabyte;+memory limit;+memory per|set_map_megabytes and set_reduce_megabytes in the paper.`);
P('g-why', 'gpu', 'Name a reason a GPU is fast at parallel work.', 'gpu-why', `
10|Thousands of cores|many cores;lots of cores;more cores;+many core;+core;+thousand|Many simple cores work at the same time.
10|One instruction, many data items|simd;simt;same instruction;data parallelism;+same instruction;+simd;+simt|Every thread runs the same code on its own data.
15|High memory bandwidth|bandwidth;fast memory;hbm;+bandwidth;+hbm|Data must arrive as fast as the cores use it.
15|Built for throughput|throughput;high throughput;+throughput|A GPU wants many results per second, not one fast result.
30|Thousands of threads|many threads;multithreading;+thread|Far more threads than cores.
30|More chip area for arithmetic|more alus;more transistors for computing;+alu;+transistor;+chip area|Less space goes to cache and control logic.
60|Fast switching between threads|cheap context switch;context switching;+switch;+context|When one warp waits for memory, another one runs.
60|Tensor cores|tensor core;matrix units;+tensor;+matrix|Special units for matrix multiplication.
85|Shared memory inside each SM|shared memory;scratchpad;+shared memory;+scratchpad|Threads in a block exchange data without going to global memory.
100|It hides memory delay|hides latency;latency hiding;+hide latenc;+hide delay|Other warps work while one waits, so the wait costs little.`);
P('g-warp', 'gpu', 'Name a fact about a warp.', 'gpu-sm', `
10|It has 32 threads|32;32 threads;thirty two threads;group of 32;+32 thread|A warp is always 32 threads on NVIDIA GPUs.
10|All threads run the same instruction|same instruction;simd;simt;+same instruction;+simt;+simd|That is SIMT: single instruction, multiple threads.
15|Its threads come from one block|part of a block;same block;+block|A block is cut into warps.
30|Different branches slow it down|branch divergence;divergence;+diverg;+branch;+if else|Both sides of the if run, one after the other.
30|A scheduler picks a ready warp|warp scheduler;scheduled;+schedul;+ready|Each SM has warp schedulers.
60|It is the smallest unit of scheduling|unit of scheduling;smallest unit;+smallest;+unit execut|Threads are never scheduled one by one.
60|Each thread has its own registers|own registers;+register;+own data|So every thread works on different data.
85|Some threads can be switched off|masked;inactive threads;+mask;+inactive;+disabled|Threads on the other branch wait without writing results.
100|Neighbouring reads are joined into one|memory coalescing;coalescing;+coalesc;+neighbour|If the 32 addresses are close together, one access is enough.`);
P('g-limit', 'gpu', 'Name something that makes a GPU program slow.', 'cuda-pitfalls', `
10|Copying data between CPU and GPU|data transfer;pcie;transfer;copying data;+transfer;+pcie;+copy|The bus between them is slow.
10|Too little data|small data;small problem;small input;+small;+little data;+few element|There is not enough work to pay for the start-up cost.
15|Branches in the code|branch divergence;if statements;divergence;+branch;+diverg;+if else|Threads in a warp cannot follow two paths at once.
15|Global memory access|slow memory access;global memory;memory latency;+global memory;+memory latenc;+memory access|It costs hundreds of clock cycles.
30|Work that is not parallel|sequential code;serial part;amdahl;dependencies;+sequential;+serial;+amdahl;+dependen|Amdahl's law: the serial part limits the speedup.
30|Not enough GPU memory|out of memory;memory size;+memory size;+out memory;+limited memory|Device memory is smaller than the host's.
60|Barriers and waiting|synchronization;barrier;syncthreads;+synchron;+barrier;+wait|Fast threads must wait for slow ones.
60|Starting a kernel|launch overhead;kernel launch;overhead;+launch;+overhead|Every launch has a fixed cost.
85|Random memory access|poor locality;non sequential access;+random;+scattered;+stride|Reads from scattered addresses cannot be joined.
100|Too few threads per SM|low occupancy;low utilization;+occupancy;+idle core;+too few thread|Then there is no other warp to run while one waits.`);
P('c-kernel', 'cuda', 'Name a fact about a CUDA kernel function.', 'cuda-program', `
10|It runs on the GPU|runs on device;gpu;device;+run gpu;+run device;+execut device|The host starts it, the device runs it.
10|It is marked with __global__|global;global keyword;+global|The qualifier tells nvcc that it is a kernel.
15|It returns void|void;returns nothing;no return value;+void;+return|Results go out through device memory.
15|Many threads run it at once|run by many threads;parallel threads;+many thread;+every thread;+each thread|Every thread runs the same function.
15|It is called with <<<blocks, threads>>>|triple angle brackets;angle brackets;launch configuration;+angle;+grid block|The launch configuration sets the grid and the block size.
30|Threads use their index to find their data|threadidx;blockidx;thread id;+index;+threadidx;+blockidx|Usually i = blockIdx.x * blockDim.x + threadIdx.x.
30|It gets pointers to device memory|device pointers;+pointer;+device memory|The pointers come from cudaMalloc.
60|It cannot read normal host memory|no access to host memory;+host memory;+cpu memory|Data must be copied to the device first.
60|The host does not wait for it|asynchronous;async;non blocking;+asynchron;+not wait|The CPU goes on right after the launch.
85|It is compiled to PTX|ptx;compiled by nvcc;nvcc;+ptx;+nvcc|nvcc separates it from the host code.
100|It can call __device__ functions|device functions;+call device;+device function|Those are helpers that also run on the GPU.`);
P('c-move', 'cuda', 'Name something about moving data between CPU and GPU in CUDA.', 'cuda-program', `
10|cudaMemcpy|cuda memcpy;memcpy;+memcpy|The function that copies.
10|Host to device|cudamemcpyhosttodevice;cpu to gpu;+host to device;+hosttodevice;+cpu to gpu|Input goes in before the kernel.
10|Device to host|cudamemcpydevicetohost;gpu to cpu;+device to host;+devicetohost;+gpu to cpu|Results come back after the kernel.
15|cudaMalloc comes first|cudamalloc;malloc;allocate memory;+malloc;+allocat|The space on the device must exist.
15|cudaFree at the end|cudafree;free;free memory;+free|Give the device memory back.
30|It is slow|slow;bottleneck;overhead;+slow;+bottleneck|The copy can take longer than the kernel.
30|CPU and GPU have separate memories|separate memory;different memory;+separate;+own memory|That is why a copy is needed at all.
30|It goes over PCIe|pcie;pci express;bus;+pci;+bus|The bus between the two chips.
60|The size is in bytes|bytes;sizeof;size in bytes;+byte;+sizeof|So you write n * sizeof(float).
85|The CPU waits until the copy is done|blocking;synchronous;+block;+wait;+synchronous|cudaMemcpy is a blocking call.
100|The destination comes first|destination first;+destination;+dst|cudaMemcpy(dst, src, bytes, direction).`);
P('x-diff', 'mix', 'Name a difference between HDFS and MapReduce.', 'link', `
10|One stores, the other computes|storage and processing;storage vs computation;+storage;+store;+process;+comput|HDFS keeps the data, MapReduce works on it.
15|DataNodes against workers|datanode vs worker;+datanode worker;+datanode task|Different names for the machines that do the job.
15|NameNode against master|namenode vs master;namenode vs jobtracker;+namenode master;+namenode jobtracker|One plans storage, the other plans tasks.
30|Blocks against splits|block vs split;blocks vs splits;+block split|A split is the input of one map task.
30|Replication against running again|replication vs re-execution;+replication execut;+replica again;+copies again|HDFS keeps copies, MapReduce repeats the work.
30|Files stay, jobs end|permanent vs temporary;+permanent;+temporary;+job end|Intermediate data is thrown away after the job.
60|Three copies against local disk|intermediate data not replicated;+intermediate;+local disk|Map output is written once, on the worker's own disk.
85|Heartbeats against pings|heartbeat vs ping;+heartbeat ping;+ping|A DataNode reports by itself. The MapReduce master asks.
100|Java against C++|java vs c++;+java|HDFS is written in Java, Google's library in C++.`);
P('x-hard', 'mix', 'Name a problem you meet when many machines or cores share one job.', 'link', `
10|Machines fail|failure;machine failure;node failure;fault;+fail;+fault;+crash|With thousands of machines, something is always broken.
10|Communication is slow|network;communication;network traffic;communication overhead;+network;+communicat|Moving data often costs more than computing.
15|Uneven work|load balancing;load imbalance;+load;+uneven;+imbalance|Everybody waits for the most loaded machine.
15|Slow machines|stragglers;straggler;+straggler;+slow machine;+slow worker|Backup tasks are the cure in MapReduce.
30|Synchronization|waiting;sync;barrier;+synchron;+wait;+barrier|Threads must agree on when to go on.
30|Dividing the data|data distribution;partitioning;splitting data;+split;+partition;+divid;+distribut|Blocks, splits and thread indexes all solve this.
60|Skewed keys|data skew;skew;+skew;+same key|One reducer gets most of the values.
60|One master for everything|single point of failure;master failure;+single point;+one master|True for both the NameNode and the MapReduce master.
60|Race conditions|race condition;race;+race;+same time|Two threads change the same value at once.
85|The serial part|amdahl;amdahls law;+amdahl;+serial;+sequential|Amdahl's law: it limits the speedup however many cores you add.
85|Damaged data|data corruption;corrupt data;+corrupt;+checksum|Checksums find it.
100|Records that always crash|bad records;skipping bad records;+bad record|MapReduce can skip them after repeated failures.`);

/* level names */
[[10, 'Halka', 'Everyone says this one.', '🫧'], [15, 'Theek', 'Fine, but many people say it.', '🐟'], [30, 'Tite bs', 'A solid answer.', '🐠'], [60, 'Tite bht', 'Few people remember this.', '🦑'], [85, 'Zabardast', 'You really read the paper.', '🐋'], [100, 'Papa level', 'The rarest answer in the sea.', '👑']].forEach(([t, name, say, e]) => Object.assign(TIERS.find(x => x.t === t), { name, say, e }));

/* spelling repair: first word by word, then the closest whole answer */
const dist = (a, b) => { let p = [...Array(b.length + 1).keys()], q = []; for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], q[j - 2] + 1); } q = p; p = c; } return p[b.length]; };
const words = s => Match.norm(s).split(' ').filter(w => w.length > 3 && !/\d/.test(w));
let real; const known = w => { if (!real) { real = new Set(['hide', 'write', 'right', 'read', 'load', 'code', 'time', 'fast', 'move', 'send', 'keep', 'make', 'work', 'help']); for (const p of BANK) for (const a of [...p.a, ...p.no]) words([a.label, a.why, ...a.alt.map(x => x.replace('+', ''))].join(' ')).forEach(x => real.add(x)); } return real.has(w); };
const vocab = p => p._v || (p._v = [...new Set([...p.a, ...p.no].flatMap(a => words([a.label, ...a.alt.map(x => x.replace('+', ''))].join(' '))))]);
const base = Match.check;
Match.check = (p, raw) => {
  const r = base(p, raw); if (r.kind !== 'miss') return r;
  let hit = false; const fixed = Match.norm(raw).split(' ').map(w => { if (w.length < 4 || /\d/.test(w) || known(w)) return w; const max = w.length < 6 ? 1 : w.length < 10 ? 2 : 3; let d = max + 1, b = w; for (const v of vocab(p)) { if (Math.abs(v.length - w.length) > max) continue; const k = dist(w, v) + (v[0] === w[0] ? 0 : .5); if (k < d) { d = k; b = v; } } if (b !== w) hit = true; return b; }).join(' ');
  if (hit) { const f = base(p, fixed); if (f.kind === 'trap') return f; if (f.a) return { kind: 'typo', a: f.a }; }
  const t = Match.tight(raw); if (t.length < 5 || /\d/.test(t)) return r; let s1 = 0, s2 = 0, who = null;
  for (const a of p.a) { let s = 0; for (const f of [a.label, ...a.alt.filter(x => x[0] !== '+')].map(Match.tight)) if (f.length > 4) s = Math.max(s, 1 - dist(t, f) / Math.max(t.length, f.length)); if (s > s1) { s2 = s1; s1 = s; who = a; } else if (s > s2) s2 = s; }
  return s1 >= .62 && s1 - s2 > .06 ? { kind: s1 >= .78 ? 'typo' : 'near', a: who } : r;
};
}
