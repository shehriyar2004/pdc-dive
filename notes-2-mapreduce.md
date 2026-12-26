# MapReduce | Processing big data on many machines. Weeks 13 and 14. | crab | 2

## m-what | What MapReduce is, and how it links to HDFS | M1,2

MapReduce is a **programming model** and also its **implementation** for processing very large data sets. It comes from the Google paper by **Jeffrey Dean and Sanjay Ghemawat** (2004). Hadoop has an open version of the same idea.

You write only two functions, **Map** and **Reduce**. The library does the hard work:

- it splits the input
- it schedules the program on many machines
- it handles machine failures
- it manages the communication between machines

**HDFS and MapReduce run on the same cluster.** The same machine is a DataNode (it stores blocks) and a worker (it runs tasks). This is how they are linked:

| Step | HDFS | MapReduce |
|---|---|---|
| Input | File is stored as blocks on DataNodes | One map task for each split, usually one block |
| Map | Tells where each block is | Runs the map task on a machine that has the block |
| Middle | Not used | Intermediate data stays on the **local disk** |
| Output | Stores the final files with replicas | Reduce tasks write the result to HDFS |

>exam MapReduce is a programming model and an associated implementation for processing and generating large data sets. Users write a map function that processes a key/value pair to generate intermediate key/value pairs, and a reduce function that merges all intermediate values with the same intermediate key.

## m-model | The programming model | M3

The computation takes a set of **input key/value pairs** and produces a set of **output key/value pairs**.

**Map** (written by you) takes one input pair and produces a set of **intermediate** key/value pairs. The **library** then groups together all intermediate values that have the same key *I*, and passes them to Reduce.

**Reduce** (written by you) takes a key *I* and the set of values for that key. It merges them into a smaller set of values. Typically it gives **zero or one output value** for each call.

The values reach Reduce through an **iterator**. So Reduce can handle lists that are **too large to fit in memory**.

**The types:**

```
map     (k1, v1)        ->  list(k2, v2)
reduce  (k2, list(v2))  ->  list(v2)
```

- Input keys and values come from a **different domain** than the output keys and values.
- Intermediate keys and values come from the **same domain** as the output keys and values.

For word count: k1 = document name, v1 = document text, k2 = a word, v2 = a count.

**Word count in pseudocode:**

```
map(String key, String value):
  // key: document name
  // value: document contents
  for each word w in value:
    EmitIntermediate(w, "1");

reduce(String key, Iterator values):
  // key: a word
  // values: a list of counts
  int result = 0;
  for each v in values:
    result += ParseInt(v);
  Emit(AsString(result));
```

Map writes every word with the count "1". Reduce adds all the counts for one word.

## m-exec | The execution workflow (Figure 1) | M4

This is the most likely long question. Learn the picture first:

```
              User Program
            /      |       \        (1) fork
           v       v        v
        worker   MASTER   worker
                /      \
   (2) assign map      (2) assign reduce

 split 0
 split 1 --(3) read--> worker --(4) local write--> local disk
 split 2                                               |
 split 3 --(3) read--> worker --(4) local write--> local disk
 split 4                                               |
                                      (5) remote read  |
                                                       v
                          output file 0 <-(6) write-- worker
                          output file 1 <-(6) write-- worker

 Input files | Map phase | Intermediate files | Reduce phase | Output files
```

Now the steps:

1. **Split and fork.** The library cuts the input files into **M splits** of 16 to 64 MB each. Then it starts many copies of the program on the cluster.
2. **Assign.** One copy is the **master**. The others are **workers**. There are M map tasks and R reduce tasks. The master picks idle workers and gives each one a task.
3. **Read.** A map worker reads its split, makes key/value pairs from it and passes each pair to your Map function. The results are kept in memory.
4. **Local write.** From time to time the buffered pairs are written to the **local disk**, divided into **R regions** by the partitioning function. The locations go to the master.
5. **Remote read.** The master tells the reduce workers about these locations. They read the data from the map workers' disks by remote procedure calls. Then they **sort** it by key, so all equal keys come together.
6. **Reduce and write.** The reduce worker goes over the sorted data. For each unique key it calls your Reduce function with the key and its values. The output goes to the final output file.
7. **Finish.** When all map and reduce tasks are complete, the master wakes up the user program.

The result is **R output files**, one for each reduce task.

>warn In the picture, numbers go only from 1 to 6. The seventh step (the master wakes up the user program) is in the text of the paper.

>paper **What the master remembers:** for each task its state (idle, in-progress or completed) and its worker. For each completed map task it also stores the locations and sizes of the R intermediate regions.

@lab mrflow

## m-wordcount | Word count with four mappers | M5

The input on the slide has four lines:

```
Deer Bear River
Car Car River
RIVER Car RIVER
Deer RIVER Bear
```

| Stage | Type | What happens |
|---|---|---|
| 1. Splitting and assigning | **Sequential** | The master gives one line to each mapper |
| 2. Mapping | **Parallel** | Every mapper emits (word, 1) |
| 3. Partial reduce in each mapper | **Parallel** | This is the combiner. It adds equal words inside one mapper. |
| 4. Gathering, shuffling and sorting | Between machines | Equal words go to the same reducer |
| 5. Reducing | **Parallel** | Every reducer adds the counts |

Follow each mapper:

| Mapper | Input | After map | After partial reduce |
|---|---|---|---|
| 1 | Deer Bear River | Deer 1, Bear 1, River 1 | Deer 1, Bear 1, River 1 |
| 2 | Car Car River | Car 1, Car 1, River 1 | **Car 2**, River 1 |
| 3 | RIVER Car RIVER | RIVER 1, Car 1, RIVER 1 | **RIVER 2**, Car 1 |
| 4 | Deer RIVER Bear | Deer 1, RIVER 1, Bear 1 | Deer 1, RIVER 1, Bear 1 |

Then the reducers:

| Key | Values that arrive | Output |
|---|---|---|
| Bear | 1, 1 | **Bear 2** |
| Car | 2, 1 | **Car 3** |
| Deer | 1, 1 | **Deer 2** |
| RIVER | 2, 1 | **RIVER 3** |
| River | 1, 1 | **River 2** |

Check: 2 + 3 + 2 + 3 + 2 = 12 words, the same as the input.

**River and RIVER are two different keys**, because the program compares text exactly. To count them together, change every word to small letters in Map.

**What the combiner saves:** without it, 12 pairs travel over the network. With it, only 10 pairs.

@lab wc

## m-mapper | C++ code: the mapper class | M6

```
#include "mapreduce/mapreduce.h"

// User's map function
class WordCounter : public Mapper {
 public:
  virtual void Map(const MapInput& input) {
    const string& text = input.value();
    const int n = text.size();
    for (int i = 0; i < n; ) {
      // Skip past leading whitespace
      while ((i < n) && isspace(text[i]))
        i++;
      // Find word end
      int start = i;
      while ((i < n) && !isspace(text[i]))
        i++;
      if (start < i)
        Emit(text.substr(start, i-start), "1");
    }
  }
};
REGISTER_MAPPER(WordCounter);
```

| Line | What it does |
|---|---|
| `class WordCounter : public Mapper` | Your class inherits from the library class `Mapper` |
| `input.value()` | The text of this input record |
| First `while` | Skips spaces before a word |
| `int start = i` | Remembers where the word begins |
| Second `while` | Moves to the end of the word |
| `if (start < i)` | Makes sure that the word is not empty |
| `text.substr(start, i-start)` | Cuts out the word. The first number is the start, the second is the **length**. |
| `Emit(word, "1")` | Sends the pair. The value is **text**, not a number. |
| `REGISTER_MAPPER(...)` | Tells the library about the class, so `main()` can use its name |

The `for` loop has no `i++` in its header, because `i` already moves inside the loop.

## m-reducer | C++ code: the reducer class | M7

```
// User's reduce function
class Adder : public Reducer {
  virtual void Reduce(ReduceInput* input) {
    // Iterate over all entries with the
    // same key and add the values
    int64 value = 0;
    while (!input->done()) {
      value += StringToInt(input->value());
      input->NextValue();
    }
    // Emit sum for input->key()
    Emit(IntToString(value));
  }
};
REGISTER_REDUCER(Adder);
```

Learn these names. You need them in every programming question:

| Call | Meaning |
|---|---|
| `input->done()` | True when there are no more values |
| `input->value()` | The current value, as text |
| `input->NextValue()` | Go to the next value. **If you forget it, the loop never ends.** |
| `input->key()` | The key of this group |
| `StringToInt`, `IntToString` | Change between text and number |
| `Emit(...)` | Writes the output. In Reduce you give only the value, because the key is already known. |

## m-main | C++ code: the main function | M8

```
int main(int argc, char** argv) {
  ParseCommandLineFlags(argc, argv);
  MapReduceSpecification spec;

  // Store list of input files into "spec"
  for (int i = 1; i < argc; i++) {
    MapReduceInput* input = spec.add_input();
    input->set_format("text");
    input->set_filepattern(argv[i]);
    input->set_mapper_class("WordCounter");
  }

  // Specify the output files:
  //   /gfs/test/freq-00000-of-00100
  //   /gfs/test/freq-00001-of-00100
  //   ...
  MapReduceOutput* out = spec.output();
  out->set_filebase("/gfs/test/freq");
  out->set_num_tasks(100);
  out->set_format("text");
  out->set_reducer_class("Adder");

  // Optional: do partial sums within map
  // tasks to save network bandwidth
  out->set_combiner_class("Adder");

  // Tuning parameters: use at most 2000
  // machines and 100 MB of memory per task
  spec.set_machines(2000);
  spec.set_map_megabytes(100);
  spec.set_reduce_megabytes(100);

  // Now run it
  MapReduceResult result;
  if (!MapReduce(spec, &result)) abort();

  // Done: 'result' structure contains info
  // about counters, time taken, number of
  // machines used, etc.
  return 0;
}
```

It has five parts:

1. **Input.** For each file name on the command line: the format (`text`), the file pattern and the mapper class.
2. **Output.** Base name, number of reduce tasks (**R = 100**, so there are 100 output files), the format and the reducer class.
3. **Combiner (optional).** It is the same `Adder` class. It does partial sums inside the map task to save network bandwidth.
4. **Tuning.** At most 2,000 machines, 100 MB of memory for each map task and each reduce task.
5. **Run.** `MapReduce(spec, &result)`. If it fails, the program stops with `abort()`. The `result` holds counters, time taken and the number of machines used.

>exam The same Adder class can be the reducer and the combiner, because addition is commutative and associative. The combiner writes to an intermediate file. The reducer writes to the final output file.

## m-examples | Five classic problems | M9

To solve any problem, ask one question first: **what is the key?** All values with the same key meet in one reducer.

| Problem | Map emits | Reduce does |
|---|---|---|
| **Distributed Grep** | The line, if it matches the pattern | Nothing new. It is an **identity function** and copies the data to the output. |
| **Count of URL Access Frequency** | (URL, 1) for each request in the web log | Adds the values: (URL, total count) |
| **Reverse Web-Link Graph** | (target, source) for each link in page *source* | Joins the sources: (target, list(source)) |
| **Term-Vector per Host** | (hostname, term vector) for each document | Adds the vectors, throws away rare words: (hostname, term vector) |
| **Inverted Index** | (word, document ID) | Sorts the IDs: (word, list(document ID)) |

A **term vector** is a list of the most important words in a document, as (word, frequency) pairs. The hostname comes from the URL of the document.

**Small examples**

- *Reverse links.* Page A links to X. Page B links to X and Y. Map emits (X, A), (X, B), (Y, B). Reduce gives X: A, B and Y: B. So you know who links to each page.
- *Inverted index.* Doc 1 = "cat dog". Doc 2 = "dog fish". The output is cat: 1. dog: 1, 2. fish: 2. This is how a search engine finds pages. It is easy to add **word positions** too.

**Pseudocode for an inverted index:**

```
map(docID, text):
  for each word w in text:
    Emit(w, docID)

reduce(w, docIDs):
  sort docIDs
  Emit(w, list of docIDs)
```

>paper The paper has a sixth example, **Distributed Sort**. Map emits (key, record). Reduce gives all pairs back unchanged. The sorting is done by the library, because keys inside a partition are always processed in order.

## m-shufmap | Shuffle, part 1: the mapper side | M10,11

**Shuffle** is everything between the end of Map and the start of Reduce. This is the big picture on slide 10:

```
MAP TASK
input split -> map -> buffer in memory
                          |  partition, sort and spill to disk
                          v
                   spill, spill, spill
                          |  merge on disk
                          v
                   one sorted file, in partitions
                          |
                          |  fetch (COPY PHASE)
                          v
REDUCE TASK        merge -> merge ("SORT PHASE")
                          |  mixture of in-memory and on-disk data
                          v
                       reduce -> output (REDUCE PHASE)
```

Each partition goes to a different reducer. Each reducer collects from many maps.

**On the mapper side:**

1. Map output is **not written to disk at once**. It goes to a memory buffer first.
2. A new **thread spills** the records to local disk, in parallel with the map.
3. Spills are written in **round robin** to the directories that you set.
4. Before writing, the thread divides the data into **partitions**. There is one partition for each reducer.
5. Inside each partition, the data is **sorted by key**.
6. If there is a **combiner**, it runs on the sorted data. The output gets smaller, so less data is written to disk and sent to the reducer.
7. At the end there may be many spills. The thread **merges** them into **one partitioned and sorted file**.
8. **Compression** of map output is a good idea: it saves disk space and network traffic. By default it is **not enabled**.
9. The file is now available to reducers over **HTTP**.
10. The maximum number of threads that serve these files is controlled by the **tasktracker**.

## m-shufred | Shuffle, part 2: the reducer side | M10,12

**Copy phase**

- Map tasks finish at different times. The reducer starts to copy its partition from each map task **as soon as that map task completes**. It does not wait for all of them.
- It copies in parallel. The default is **5 threads**.
- If the map output is **small**, it goes to the memory of the reduce **JVM**. If not, it goes to **disk**.
- A **background thread merges** the files on disk into larger sorted files. This saves time later.
- Compressed map output must be **decompressed first**.

**Sort phase** (merge phase is a better name)

- It starts when all map outputs have been copied.
- The data was already sorted on the map side. So now it is only **merged**, and the order is kept. This is done in rounds (the slide calls it round robin).

**Reduce phase**

- The last round does **not** make one single sorted file. It feeds the files **directly** into the reduce function. This **saves a trip to disk**.
- Reduce does its work and writes the output, typically to **HDFS**.

>ask Why is it called the sort phase if nothing is sorted? | The real sorting happened on the map side. Here the sorted pieces are only merged and their order is kept. The slide itself says that it should be called the merge phase.

| | Mapper side | Reducer side |
|---|---|---|
| Main work | Buffer, partition, sort, spill, merge | Copy, merge, reduce |
| Where data is | Memory, then local disk | JVM memory or local disk |
| Combiner | Runs here | Only on the map side in these slides |
| Final output | One sorted file on local disk | Result in HDFS |

@lab shuffle

## m-problem | The web log problem | M13-16

This is a real exam-style question in the slides (it is marked Q8). Practise writing it by hand.

**The question.** A large web log is stored on HDFS as a CSV file. Each line has these fields: hostname, host IP address, timestamp, browser name (Chrome, Firefox, Edge), URL requested, amount of data sent. Write Map and Reduce code for:

- **(a)** How much data is requested for each unique URL?
- **(b)** Which host provided the URL? The output has the hostname and a string with the URL count, joined with a list of all URLs.
- **(c)** Count the hosts. One output file has the sentence "This cluster consists of 250 hosts", where 250 is the computed value.

**How to think:**

| Part | Key | Value | Reduce |
|---|---|---|---|
| (a) | URL | Data sent | Add the values |
| (b) | Hostname | URL | Count them and join them |
| (c) | The same word "HOST" for all | Hostname | Count different names |

**Example.** Four log lines, with only the fields that we need:

| Host | URL | Data |
|---|---|---|
| h1 | /a | 10 |
| h1 | /b | 5 |
| h2 | /a | 20 |
| h1 | /a | 10 |

(a) gives /a: **40** and /b: **5**. (b) gives h1: **"3 URLs. List: /a,/b,/a"** and h2: **"1 URLs. List: /a"**. (c) gives **2 hosts**.

**(a) Data for each URL**

```
Map(const MapInput& input) {
  const string& line = input.value();
  string url  = get_key(line, "REQ_URL");
  string size = get_value(line, "DATA_SENT");
  Emit(url, size);
}
Reduce(ReduceInput* input) {
  int64 total = 0;
  while (!input->done()) {
    total += StringToInt(input->value());
    input->NextValue();
  }
  Emit(IntToString(total));   // the key is the URL
}
```

**(b) Count and list of URLs for each host**

```
Map(const MapInput& input) {
  const string& line = input.value();
  string host = get_key(line, "HOST");
  string url  = get_value(line, "REQ_URL");
  Emit(host, url);
}
Reduce(ReduceInput* input) {
  string list = "";
  int64 count = 0;
  while (!input->done()) {
    count++;
    if (count > 1) list += ",";
    list += input->value();
    input->NextValue();
  }
  // after the loop, not inside it
  Emit(IntToString(count) + " URLs. List: " + list);
}
```

**(c) Number of hosts**

```
Map(const MapInput& input) {
  const string& line = input.value();
  string host = get_key(line, "HOST");
  if (check_valid_host(host))
    Emit("HOST", host);   // the same key for all
}
Reduce(ReduceInput* input) {
  set<string> hosts;      // keeps each name only once
  while (!input->done()) {
    hosts.insert(input->value());
    input->NextValue();
  }
  Emit("This cluster consists of " +
       IntToString(hosts.size()) + " hosts");
}
// in main(): out->set_num_tasks(1);
```

For very big data, one reducer may be too slow for (c). Then use two jobs. The first has key = hostname and removes repeats. The second counts the names.

**What the slide code looks like.** The solution for (a) is on slide 14, (b) is on slide 15 and (c) is on slide 16. The slides use two helper functions, `get_key(str, "REQ_URL")` and `get_value(str, "DATA_SENT")`, to take one field out of a line.

>warn **Four problems in the slide code.** 1. It reads the line into `str`, but then uses `text.size()`. There is no `text`. 2. In (a), `Emit(value)` sends a number. It should be `Emit(IntToString(value))`. 3. In (b), the line that adds the count and "URLs. List:" is **inside** the loop, so it repeats for every URL. It must come after the loop. 4. In (c), the map emits ("HOST", 1) for **every log line**. This counts requests, not hosts. In our example the slide's code gives 4, but the right answer is 2.

>ask In (c), why is there only one reducer? | Every pair has the same key, "HOST". All values with one key go to one reducer. That is why there is one sentence in one output file. Also set `out->set_num_tasks(1)`.

## m-fault | Fault tolerance (from the paper) | P

The slides name the paper as reading, so know these points too.

**Worker failure.** The master **pings** every worker. If there is no answer, the worker is marked as failed.

| Task on the failed worker | What happens | Why |
|---|---|---|
| Map, in progress | Runs again | It was not finished |
| Map, **completed** | **Runs again** | Its output was on the dead machine's **local disk** |
| Reduce, in progress | Runs again | It was not finished |
| Reduce, completed | Does **not** run again | Its output is in the **global file system** |

**Master failure.** The master could save checkpoints and restart from them. Google's version simply stops the job, and the client can start it again.

**Atomic commit.** Each running task writes to **temporary files**. When it is done, the file is renamed in one step. So if two machines run the same reduce task, only one final file is kept.

**Backup tasks.** A **straggler** is a machine that takes very long for the last few tasks. The cause may be a bad disk or other jobs on that machine. When the job is almost done, the master starts **backup copies** of the tasks still in progress. The first copy to finish wins. In the sort test, the job took 44% longer without backup tasks.

@lab straggler

## m-refine | Locality, task size and extra features (from the paper) | P

**Locality.** Network bandwidth is scarce. The master tries to run a map task on a machine that has a copy of the input. If it cannot, it chooses a machine near the data, for example on the same network switch.

**Task granularity.** M and R should be much larger than the number of workers. Then work is balanced better, and recovery is faster. The limits: the master makes **O(M + R)** scheduling decisions and keeps **O(M × R)** state in memory. A typical run at Google: M = 200,000, R = 5,000, with 2,000 workers.

| Feature | In simple words |
|---|---|
| Partitioning function | Decides which reducer gets a key. Default: `hash(key) mod R`. With `hash(Hostname(url)) mod R`, all URLs of one host go to one file. |
| Ordering guarantee | Inside one partition, keys are processed in increasing order |
| Combiner function | A small reduce on the map machine. It saves network traffic. |
| Input and output types | In text mode, the key is the offset in the file and the value is the line |
| Side effects | A task can write extra files, but you must make this safe yourself |
| Skipping bad records | If one record always crashes the code, it can be skipped |
| Local execution | Run all on one machine to find bugs |
| Status information | The master shows web pages with the progress |
| Counters | Count events, for example the number of words in capital letters |

@lab mrcalc
