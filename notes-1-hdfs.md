# HDFS | The Hadoop Distributed File System. Weeks 12 and 13. | dumbo | 1

## h-what | What HDFS is and why it exists | H1-4,26

HDFS is short for **Hadoop Distributed File System**. It is the file system part of Hadoop. A normal file system keeps files on one computer. HDFS keeps files on hundreds or thousands of computers and makes them look like one big disk.

It has two goals:

1. **Reliability.** Very large data sets must be stored safely, even when machines break.
2. **High bandwidth.** The data must stream quickly to user programs.

One idea gives both: **replication**. File content is copied to several machines, called **DataNodes**. If one machine dies, the other copies are still there. Many copies also mean many places to read from at the same time.

>exam HDFS is the file system component of Hadoop. It is designed to store very large data sets reliably, and to stream those data sets at high bandwidth to user applications. Both are achieved by replicating file content on multiple machines (DataNodes).

The slides are based on the paper by **Konstantin Shvachko, Hairong Kuang, Sanjay Radia and Robert Chansler** from Yahoo!. They cover four areas:

| Area | What is inside |
|---|---|
| Architecture | NameNode, DataNodes, HDFS Client, CheckpointNode, BackupNode, snapshots |
| File I/O and replica management | Read and write, block placement, replication management, balancer |
| Practice at Yahoo! | Hardware, storage, durability, benchmarks |
| Future work | Automatic failover, more than one NameNode |

## h-blocks | Files are cut into blocks, and blocks are copied | H5,6

HDFS is a **block-structured** file system.

- A file is broken into blocks of **128 MB**. This size can be changed for each file.
- One file can have many blocks. The blocks are stored across one or more machines in the cluster.
- Each block is **replicated** on several machines to prevent loss of data. The usual number is 3.

Slide 6 shows a file with five blocks on five servers. Every block appears on exactly three servers:

| Server | Blocks it holds |
|---|---|
| Server 1 | 2, 4, 5 |
| Server 2 | 1, 2, 5 |
| Server 3 | 1, 3, 4 |
| Server 4 | 2, 3, 4 |
| Server 5 | 1, 3, 5 |

Test it: remove any one server. Every block still has at least two copies. Remove any two servers. Every block still has at least one copy.

**Example.** A 300 MB file has 3 blocks: 128 + 128 + 44 MB. With 3 copies there are 9 block replicas, and they use 900 MB of real disk space. The last block takes only 44 MB, not a full 128 MB.

@lab blocks

## h-meta | Metadata and data live on different servers | H7

HDFS stores two kinds of information, and it keeps them apart.

| | Metadata | Application data |
|---|---|---|
| What it is | Information about files | The real content of files |
| Stored on | **NameNode** (the master) | **DataNodes** (the slaves) |
| Size | Small, fits in memory | Very big, on many disks |

**Metadata** means two things together:

- the **inode** of each file or directory. It holds attributes: permissions, modification time, access time, namespace quota and disk space quota.
- the **list of blocks** that belong to the file.

All servers are **fully connected**. They talk with **TCP-based protocols** (RPC, remote procedure call).

>ask Why keep metadata on its own server? | Metadata requests are small and need fast answers. Data transfers are big and slow. If both used the same server, big transfers would block the small requests. Now the client asks the NameNode a quick question and moves the heavy data directly with DataNodes.

## h-namenode | The NameNode and its six jobs | H8,10

There is a **single NameNode** in a cluster. It does six jobs:

1. **Keeps the namespace tree.** This is the hierarchy of files and directories. It handles opening, closing and renaming.
2. **Maps blocks to DataNodes.** It knows the physical location of file data.
3. **Keeps file metadata** (the inodes).
4. **Authorization and authentication.** It checks who you are and what you may do.
5. **Collects block reports** from DataNodes.
6. **Replicates missing blocks** by giving orders to DataNodes.

The **entire namespace is in RAM**, so access to metadata is fast.

Slide 10 shows the table inside a NameNode. Each row has a file name, the number of replicas and the block IDs:

| File name | Replicas | Block IDs |
|---|---|---|
| /users/sameerp/data/part-0 | 2 | 1, 3 |
| /users/sameerp/data/part-1 | 3 | 2, 4, 5 |

So on the DataNodes, blocks 1 and 3 appear two times, and blocks 2, 4 and 5 appear three times. In total there are 2×2 + 3×3 = **13 replicas**.

>ask Why only one NameNode? | One master makes the design simple, because one place has the correct view of everything. The benchmark on slide 43 shows that one NameNode is fast enough: more than 126,000 file opens each second. The weak side is that memory limits the number of files, and if it stops, the cluster stops.

## h-datanode | The DataNode does the heavy work | H9

- It **serves read and write requests** from clients.
- It **creates, deletes and replicates blocks** when the NameNode tells it to.
- It **sends block reports** to the NameNode from time to time.

Clients read and write blocks **directly** on DataNodes. HDFS also tells programs where each block is. So MapReduce can send the program to the machine that already has the data.

>exam Bring computation to the data, not data to the computation. HDFS makes this possible because it exposes the location of block replicas.

>paper On a DataNode, each replica is two files: one for the data, and one for its metadata (checksums and the generation stamp). At start-up a DataNode does a **handshake**. The NameNode checks the namespace ID and the software version. If they do not match, the DataNode shuts down. Each DataNode also has a **storage ID**, so it is recognised even if its IP address changes.

## h-archfig | The architecture figure, explained in three parts | H11-14,27

The same figure is on slides 11 to 14 and 27. Read it from left to right: client read, replication between DataNodes, client write. This is a likely "draw and explain" question.

| Part | What happens, in order |
|---|---|
| **Client read** | 1. Client calls `getLocations` and `getFileInfo` on the NameNode. 2. It gets the block locations. 3. It reads the blocks directly from DataNodes. |
| **Replication** | 1. The NameNode sees that a block (b3) has too few copies. 2. It gives a `copy` order to a DataNode that has b3. 3. That DataNode copies b3 to another DataNode. 4. The new holder tells the NameNode `blockReceived`. |
| **Client write** | 1. Client calls `create` and `addBlock` on the NameNode. 2. It writes the block (b5) to the first DataNode. 3. That node writes to the second, and the second to the third. |

The NameNode box in the figure holds two things: the **metadata** (in memory) and the **metadata log** (the journal on disk).

>ask How does the NameNode know that a copy of b3 is dead, and how does it learn about the new copy? | From heartbeats. When a DataNode stops sending heartbeats, its replicas are counted as lost. After copying, the new DataNode tells the NameNode that it received the block, and its next block report also lists it.

## h-heartbeat | Heartbeats and block reports | H15-18

A **heartbeat** is a small message from a DataNode to the NameNode. It confirms two things: the DataNode is **operating**, and the block replicas it hosts are **available**.

The picture on slides 16 and 18 is a short talk between them:

| Who | Message |
|---|---|
| DataNode 1 | "I'm alive!" |
| DataNode 1 | "I have blocks: A, C" |
| NameNode | "Awesome! Thanks." |

After that the NameNode writes: DN1 has A, C. DN2 has A, C. DN3 has A, C. And File.txt = A, C.

The rules on the slide:

- Heartbeats go over **TCP every 3 seconds**.
- **Every 10th heartbeat is a block report.**
- The NameNode **builds its metadata from block reports**.

A **block report** lists every replica that the DataNode has. Each entry has three fields:

| Field | Why it is needed |
|---|---|
| Block ID | Says which block it is |
| Generation stamp | Shows if the copy is old. A copy with an older stamp missed an update. |
| Length | Shows if the copy is complete |

Block reports give the NameNode an **up-to-date view** of where replicas are.

>warn Two sources, two numbers. The slide says every 10th heartbeat is a block report. The paper says a block report is sent **every hour**. Write the number of the source that the question names.

>paper If no heartbeat comes for **10 minutes**, the NameNode calls the DataNode dead and starts to make new copies. A heartbeat also carries total storage, storage in use and the number of transfers running. The NameNode uses these numbers for space allocation and load balancing.

## h-recovery | When a DataNode dies | H19,20

The NameNode **never calls DataNodes directly**. It waits for a heartbeat and puts its orders in the **reply**. The orders are:

- **replicate blocks** to other nodes. Two reasons: a DataNode died, or data should be copied to a local node.
- **remove** local block replicas
- **re-register** or **shut down** the node

>paper There is one more order: send an immediate block report.

**Slide 20, step by step.** DataNode 3 has blocks A and C, and it dies.

1. Heartbeats from DN3 stop. **Missing heartbeats mean a lost node.**
2. The NameNode looks in its metadata and finds the affected data: blocks A and C now have too few copies.
3. It uses the **Rack Awareness script** to choose a good place. Rack 1 has DN1 and DN2. Rack 5 has DN3. Rack 9 has DN8.
4. It tells a DataNode that still has the data: "Copy blocks A, C to Node 8."

Why Node 8? The living copies are on DN1 and DN2, and both are in Rack 1. Node 8 is in another rack, so the data is on two racks again.

>exam To recognise and respond to failures, the NameNode must continually check the health of the cluster. The heartbeat gives it this check. It then sends instructions as replies to heartbeats.

@lab cluster

## h-journal | When the NameNode dies: journal and checkpoint | H21,22

A dead DataNode is easy, because the NameNode notices it. But what if the NameNode itself dies? Its metadata is in RAM, and RAM is lost when power goes. So two things are kept on disk:

| Term | Meaning |
|---|---|
| **Image** | The live metadata in the NameNode's RAM |
| **Checkpoint** | A saved copy of the image, in the native file system of the local host |
| **Journal** | The **modification log**: a list of every change since that checkpoint |

**Restart in three steps:**

1. Load the image from the **checkpoint**.
2. **Replay** the changes in the journal, until the image matches the last state.
3. Wait for **block reports**, because block locations are not saved in the checkpoint.

**Small example.** The checkpoint says there are files a and b. The journal says: create c, delete a, rename b to d. After replay the namespace has c and d.

>paper Every change is written to the journal and flushed to disk **before** the client gets its answer. To be safe, the checkpoint and journal are stored in several places, and one of them is usually a remote NFS server.

## h-checkpoint | CheckpointNode: keeps the journal short | H23

With time the journal gets very long. A long journal is slow to replay, and it has more chance of being lost or corrupted. The CheckpointNode solves this. It is another **role** that a NameNode can have.

>exam When the journal becomes too long, the CheckpointNode combines the existing checkpoint and journal to create a new checkpoint and an empty journal.

1. Download the current checkpoint and journal from the NameNode.
2. Merge them locally.
3. Return the new checkpoint to the NameNode. The journal can now start empty.

>ask Why use a separate machine for this? | Merging needs the whole image in memory, so it needs as much RAM as the NameNode itself. On one host, both would fight for memory. That is why the CheckpointNode usually runs on a different host.

>paper Making a checkpoint **every day** is good practice. A cluster that ran for a week without one needs about an hour just to process the journal at restart.

## h-backup | BackupNode: a read-only NameNode | H24

The BackupNode keeps an **in-memory, up-to-date image** of the namespace. It is **always synchronized** with the NameNode.

It works like this: the NameNode sends it a stream of journal transactions. The BackupNode **saves them to its own storage directories** and **applies them to its own image in memory**.

If the NameNode fails, the BackupNode's **image in memory** plus the **checkpoint on disk** are a record of the latest namespace state.

| | CheckpointNode | BackupNode |
|---|---|---|
| Can also make checkpoints | Yes | Yes |
| Image in memory always in sync | No | **Yes** |
| Must download checkpoint and journal | Yes | No, it already has them |
| How it gets changes | Downloads files sometimes | A live stream |
| Can act as a read-only NameNode | No | Yes, but without block locations |

>ask Do the CheckpointNode and BackupNode talk to each other, and do they slow the NameNode? | They do not contact each other. Both talk only to the NameNode. The effect on performance is small, because the NameNode sends them data from separate threads.

@lab journal

## h-snapshot | Snapshots protect you during upgrades | H25

During a software upgrade the risk of damage is higher, because of **software bugs** or **human mistakes**. A snapshot makes this risk smaller.

- It **persistently saves the current state** of the file system: both **data and metadata**.
- If the upgrade loses or corrupts data, the administrator can **roll back**. HDFS returns to the namespace and storage state at the time of the snapshot.

>paper Only **one** snapshot can exist. It is created at cluster start-up when the administrator asks for it. DataNodes do not copy the data. They make **hard links** to the block files, so a snapshot needs little extra space. When a block is changed later, the DataNode uses copy-on-write, so the old version stays safe.

## h-rack | Rack awareness: where copies should go | H28-30

A big cluster cannot connect every node to one switch (a **flat topology** is not practical). So nodes are put in **racks**:

- Nodes in one rack share **one switch**.
- Rack switches are connected by one or more **core switches**.
- Traffic between two racks goes through several switches, so it is slower.

Figure 3 in the paper has two racks:

```
                    /  (core switch)
          __________|__________
         |                     |
       Rack 0                Rack 1
     (switch)               (switch)
     |   |   |              |   |   |
   DN00 DN01 DN02         DN10 DN11 DN12
```

**Distance** is counted in steps up the tree. DN00 and DN01 are at distance 2. DN00 and DN10 are at distance 4. HDFS uses these numbers to find the closest copy.

>exam Default replica placement policy. 1. No DataNode contains more than one replica of any block. 2. No rack contains more than two replicas of the same block, provided there are sufficient racks on the cluster.

**Why? (slide 30)** So that you never lose all data if an **entire rack fails**. The slide has File.txt with three blocks:

| Block | Copies on | Racks used |
|---|---|---|
| Blk A | DN1, DN5, DN6 | Rack 1 and Rack 5 |
| Blk B | DN7, DN1, DN2 | Rack 5 and Rack 1 |
| Blk C | DN5, DN8, DN9 | Rack 5 and Rack 9 |

Switch off Rack 5. Block A is still on DN1. Block B is still on DN1 and DN2. Block C is still on DN8 and DN9. Nothing is lost.

>ask Why not put all three copies on three different racks? | It would be a little safer, but every write would cross the core switch two times. Two copies in one rack is the middle way: writes are cheaper, and the data still survives a rack failure.

## h-write | Writing a file: the pipeline | H31-33

**Phase 1: prepare (slide 31)**

1. Client to NameNode: "I want to write File.txt Block A."
2. The NameNode gives the block a **unique block ID** and chooses DataNodes 1, 5 and 6. Two are in the same rack and one is in a different rack.
3. NameNode to client: "OK. Write to DataNode 1", with the list 1, 5, 6.
4. Client to DN1: "Duplicate Block A to DN5 and DN6."
5. DN1 asks DN5: "Ready?" DN5 asks DN6: "Ready?"
6. "Ready!" comes back along the same chain to the client.

The order in the pipeline **minimizes the total network distance** from the client to the last DataNode. The slide gives two reasons for this placement: **data protection**, and **data locality** for MapReduce.

**Phase 2: send the data (slide 32)**

- The client sends the block only to DN1. DN1 passes it to DN5 **while it is still receiving it**. DN5 passes it to DN6 in the same way.
- The connection is TCP, **port 50010**.
- Bytes move as **packets**. The client buffers bytes until a packet is full, typically **64 KB**, and then pushes it into the pipeline.

**Phase 3: success (slide 33)**

1. Each DataNode tells the NameNode "Block received".
2. "Success" goes back to the client.
3. The client tells the NameNode "Success".
4. The NameNode saves in its metadata which DataNodes hold Block A. Then the same steps start for Block B.

>ask Why a pipeline, and not three copies sent by the client? | The client would need three times the outgoing bandwidth. In a pipeline each machine sends the block once, so the load is shared, and all copies are written almost at the same time.

>paper HDFS has a **single writer and many readers**. The writer holds a **lease** and renews it with heartbeats. After a soft limit another client can take over. After the hard limit of one hour, HDFS closes the file. Written bytes cannot be changed, only appended. The client can call `hflush` to make sure that data is visible to readers. Each packet also has a **checksum**.

@lab write

## h-span | A wide spread gives more speed | H34

Slide 34 shows File.txt spread over the whole cluster. Two factors decide how wide it spreads: the **block size** and the **file size**.

More blocks → more machines → more CPU cores and disks work on the file → more parallel power → faster results. This is why companies build large, wide clusters.

**Example.** A 1 GB file (1,024 MB) with 128 MB blocks has 8 blocks, so 8 machines can work at once. With 64 MB blocks it has 16 blocks, so 16 machines can work. But smaller blocks also mean more metadata in the NameNode's memory.

## h-read | Reading a file | H35

1. Client to NameNode: "Tell me the block locations of Results.txt."
2. The NameNode returns a DataNode list for **each block**: Blk A = 1, 5, 6. Blk B = 8, 1, 2. Blk C = 5, 8, 9.
3. The client picks the **first DataNode** in each list. So it uses DN1 for A, DN8 for B and DN5 for C.
4. The client reads the blocks **one after another** (sequentially).

The first DataNode is the best choice because each list is **sorted by distance** from the client. The file data never goes through the NameNode.

>paper If a DataNode does not answer, the client tries the next one in the list. The client also checks the checksum. If it does not match, it tells the NameNode and reads another copy.

@lab read

## h-balancer | The balancer | H36,37

**The problem (slide 36).** Racks 1 and 2 are old, and File.txt is on them. You add two new racks. The old data does **not** move by itself. Then three things happen:

1. The new servers sit **idle** with no data ("I'm bored!"), until new data is loaded.
2. If Racks 1 and 2 are busy, the **Job Tracker** must give map tasks to new servers that do not have the block ("I was assigned a Map Task but don't have the block. Guess I need to get it.").
3. The new servers pull the data over the network. So there is **more network traffic**, and **jobs finish later**.

Hadoop prefers local processing if possible, and an unbalanced cluster makes that harder.

**The solution (slide 37).** Run the command `hadoop balancer`.

- It compares the used storage on the nodes and moves blocks from **fuller nodes to emptier nodes**.
- It works until every node is inside a **threshold**.
- It runs in the **background** and does not interfere with MapReduce or HDFS.
- Its default speed limit is **1 MB/s**.

>paper A node is balanced when its utilization differs from the utilization of the whole cluster by no more than the threshold. The balancer never reduces the number of replicas or the number of racks of a block.

@lab balance

## h-yahoo | HDFS at Yahoo!: hardware and storage | H38-40

Yahoo! started to use Hadoop inside the company at the end of **2006**. Its clusters had about **3,500 nodes**. The speaker notes say that these numbers are out of date now, but they are still the numbers for the exam.

| Part of a typical node | Value |
|---|---|
| CPU | 2 quad-core Xeon processors at 2.5 GHz |
| Operating system | Red Hat Enterprise Linux Server 5.1 |
| Java | Sun Java JDK 1.6.0_13-b03 |
| Disks | 4 directly attached SATA drives, 1 TB each |
| RAM | 16 GB |
| Network | 1-gigabit Ethernet |

**Disk use.** 70% is for HDFS. The rest is for the operating system, logs and the space where map tasks spill their output.

**NameNode and BackupNode** machines are special. They have up to **64 GB of RAM**, and application tasks are never given to them.

**The storage sum:**

```
3,500 nodes x 4 TB x 70%   = 9,800 TB = 9.8 PB of blocks
9.8 PB / 3 replicas        = about 3.3 PB for users
so 1,000 nodes             = about 1 PB for users
```

>ask Why is MapReduce intermediate data not stored in HDFS? | 1. Reading and writing HDFS is expensive, because every block is copied three times over the network. 2. If intermediate data is lost, the map task can run again and give the same result, because it is deterministic.

## h-durable | Can data still be lost? | H41

| Type of failure | What happens |
|---|---|
| **Uncorrelated node failures** (random single machines) | Three copies are a robust guard. |
| **Rack switch fails** (correlated failure) | Data is safe, because each block has a replica on another rack. |
| **Core switch fails** (correlated failure) | It can cut off several racks, so some blocks may be unavailable until it is fixed. |
| **Loss of electrical power** to the cluster | A large cluster loses a **handful of blocks** at a power-on restart, because some nodes do not come back. |

**Correlated** means that many machines fail together for one reason. Replication protects very well against single failures, and less well when many machines stop at the same moment.

>paper About **0.8%** of nodes fail each month. The blocks of a failed node are copied again in about **two minutes**, because the work is shared by many nodes. The chance of losing a block in one year is less than 0.005. After a power loss, 0.5% to 1% of nodes do not come back.

## h-bench | Benchmarks | H42,43

**Sort benchmark** (records of 100 bytes with a 10-byte key):

| | 1 TB | 1,000 TB (1 PB) |
|---|---|---|
| Nodes | 1,460 | 3,658 |
| Map tasks | 8,000 | 80,000 |
| Reduce tasks | 2,700 | 20,000 |
| Time | 62 s | 58,500 s |
| HDFS I/O, whole cluster | 32 GB/s | 34.2 GB/s |
| HDFS I/O, each node | 22.1 MB/s | 9.35 MB/s |
| Replicas used | 1 | 2 |

>ask Why did the 1 PB run use two replicas? | The run is long and uses thousands of machines. If one machine in a thousand dies, then in ten thousand machines about ten die. At this size a failure is normal, so a second copy is necessary.

**NameNode throughput** (operations each second):

| Operation | Per second | Changes the namespace? |
|---|---|---|
| Open file for read | 126,100 | No |
| Create file | 5,600 | Yes |
| Rename file | 8,300 | Yes |
| Delete file | 20,700 | Yes |
| DataNode heartbeat | 300,000 | No |
| Blocks report (blocks each second) | 639,700 | No |

Look at the pattern: **reads are fast, changes are slow**. Create, rename and delete must be written to the journal on disk first. Opening a file and handling a heartbeat only use memory.

## h-future | Future work | H44

- **Automated failover.** The plan was to use **ZooKeeper**, Yahoo!'s distributed consensus technology, so that a backup takes over by itself when the NameNode dies.
- **Scalability of the NameNode.** The solution is to allow **multiple namespaces and NameNodes** that share the physical storage in one cluster.
- **Drawback.** Many independent namespaces cost more to manage.

>note Today's Hadoop already has both. They are called NameNode High Availability and HDFS Federation. This is extra knowledge, and it is not on the slide.
