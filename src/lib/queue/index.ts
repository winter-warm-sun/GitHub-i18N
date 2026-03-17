import { EventEmitter } from "events";

interface Job<T> {
  id: string;
  data: T;
  status: "pending" | "running" | "completed" | "failed";
  error?: Error;
  createdAt: Date;
}

type Processor<T> = (data: T) => Promise<void>;

class LocalQueue<T> extends EventEmitter {
  private jobs = new Map<string, Job<T>>();
  private queue: string[] = [];
  private running = 0;
  private processor?: Processor<T>;
  private readonly concurrency: number;

  constructor(concurrency = 3) {
    super();
    this.concurrency = concurrency;
  }

  setProcessor(fn: Processor<T>): void {
    this.processor = fn;
  }

  async add(data: T): Promise<string> {
    const id = crypto.randomUUID();
    this.jobs.set(id, { id, data, status: "pending", createdAt: new Date() });
    this.queue.push(id);
    this.drain();
    return id;
  }

  private drain(): void {
    while (this.running < this.concurrency && this.queue.length > 0) {
      const id = this.queue.shift()!;
      this.run(id);
    }
  }

  private async run(id: string): Promise<void> {
    const job = this.jobs.get(id);
    if (!job || !this.processor) return;

    this.running++;
    job.status = "running";

    try {
      await this.processor(job.data);
      job.status = "completed";
    } catch (err) {
      job.status = "failed";
      job.error = err as Error;
      this.emit("failed", job, err);
    } finally {
      this.running--;
      this.drain();
    }
  }
}

export interface TranslationJobData {
  taskId: string;
  userId: string;
  repositoryId: string;
  targetLanguages: string[];
}

export const translationQueue = new LocalQueue<TranslationJobData>(3);
