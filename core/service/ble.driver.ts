export type EboardCue = 'move' | 'bot' | 'illegal' | 'timeWarning' | 'outOfTime';

export interface BleBoardDriver {
  readonly id: string;
  readonly name: string;
  readonly filters: BluetoothLEScanFilter[];
  readonly optionalServices: BluetoothServiceUUID[];

  matches(device: BluetoothDevice): boolean;
  attach(server: BluetoothRemoteGATTServer, onBoard: (brd: string) => void): Promise<void>;
  detach(): Promise<void>;

  showMove(from: number, to: number): Promise<void>;
  clearLeds(): Promise<void>;
  beep(cue: EboardCue): Promise<void>;
}

export function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    t = setTimeout(() => reject(new Error(label + ' timed out after ' + ms + 'ms')), ms);
  });

  // Suppress unhandled rejection in p if it loses the race
  p.catch(() => {});

  return Promise.race([p, timeout]).finally(() => {
    if (t) clearTimeout(t);
  }) as Promise<T>;
}
