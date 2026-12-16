export class IdAllocator {
  private next = 0;
  private end = 0; // the block is [next, end)
  private refilling: Promise<void> | null = null;

  constructor(
    private readonly fetchBlockStart: () => Promise<number>,
    private readonly blockSize: number,
  ) {}

  async take(): Promise<number> {
    while (this.next >= this.end) {
      this.refilling ??= this.fetchBlockStart()
        .then((start) => {
          this.next = start;
          this.end = start + this.blockSize;
        })
        .finally(() => {
          this.refilling = null;
        });
      await this.refilling;
    }
    return this.next++;
  }
}
