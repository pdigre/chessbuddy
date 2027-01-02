import { BleBoardDriver, EboardCue, withTimeout } from './ble.driver';
import { decodeHex } from './chessnut.util';

const CN1 = '1b7e8261-2877-41c3-b46e-cf057c562023';
const CN2 = '1b7e8271-2877-41c3-b46e-cf057c562023';
const CN3 = '1b7e8281-2877-41c3-b46e-cf057c562023';
const CN4 = '9e5d1e47-5c13-44a0-b635-82ad38a1386f';

// Documented characteristic UUIDs
const CH_WRITE = '1b7e8272-2877-41c3-b46e-cf057c562023';
const CH_CONFIRM = '1b7e8273-2877-41c3-b46e-cf057c562023';
const CH_BOARD_DATA = '1b7e8262-2877-41c3-b46e-cf057c562023';

// Nordic UART Service (NUS) UUIDs
const NUS_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';

type BeepPreset = {
  duration: number;
  frequency: number;
  label: string;
};

const BEEP_PRESETS: Record<EboardCue, BeepPreset> = {
  illegal: { duration: 50, frequency: 3000, label: 'Tiny click' },
  move: { duration: 200, frequency: 1000, label: 'Move click' },
  bot: { duration: 200, frequency: 800, label: 'Bot click' },
  timeWarning: { duration: 200, frequency: 2000, label: 'Time click' },
  outOfTime: { duration: 3000, frequency: 2000, label: 'Out of time' },
};

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join(' ');
}

function isPrefix(bytes: Uint8Array, prefix: number[]) {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}

function writeBit(p: number, grid: number[]) {
  // Set the bit corresponding to square p. XOR toggles the bit.
  grid[(p - (p % 8)) / 8] ^= 1 << (7 - (p % 8));
}

export class ChessnutDriver implements BleBoardDriver {
  readonly id = 'chessnut';
  readonly name = 'Chessnut Air';
  readonly filters: BluetoothLEScanFilter[] = [{ namePrefix: 'Chessnut' }];
  readonly optionalServices: BluetoothServiceUUID[] = [CN1, CN2, CN3, CN4, NUS_SERVICE_UUID];

  // Retain subscribed characteristics & listeners while connected to avoid GC/lifecycle quirks
  private subscribed: Array<{
    char: BluetoothRemoteGATTCharacteristic;
    listener: (event: Event) => void;
  }> = [];
  private writeChar: BluetoothRemoteGATTCharacteristic | null = null;

  matches(device: BluetoothDevice): boolean {
    return (device.name || '').startsWith('Chessnut');
  }

  async attach(server: BluetoothRemoteGATTServer, onBoard: (brd: string) => void): Promise<void> {
    await this.detach();

    const requiredServiceUuids = [CN1, CN2];
    const optionalServiceUuids = [CN3, CN4, NUS_SERVICE_UUID];
    const services: BluetoothRemoteGATTService[] = [];

    for (const uuid of requiredServiceUuids) {
      console.log('Bluetooth: Fetching primary service: ' + uuid);
      const s = await withTimeout(
        server.getPrimaryService(uuid),
        7000,
        'getPrimaryService ' + uuid
      );
      console.log('Bluetooth: Got primary service: ' + s.uuid);
      services.push(s);
    }

    for (const uuid of optionalServiceUuids) {
      console.log('Bluetooth: Fetching optional primary service: ' + uuid);
      try {
        const s = await withTimeout(
          server.getPrimaryService(uuid),
          2000,
          'getPrimaryService ' + uuid
        );
        console.log('Bluetooth: Got optional primary service: ' + s.uuid);
        services.push(s);
      } catch (e) {
        console.warn('Bluetooth: Optional service not available: ' + uuid, e);
      }
    }

    let ss1 = services.find(s => s.uuid.toLowerCase() === CN1);
    let ss2 = services.find(s => s.uuid.toLowerCase() === CN2);

    if (!ss1 || !ss2) {
      console.warn(
        'Bluetooth: Missing CN1/CN2 after explicit fetch; trying getPrimaryServices() fallback'
      );
      try {
        const allServices = await withTimeout(
          server.getPrimaryServices(),
          7000,
          'getPrimaryServices'
        );
        ss1 = ss1 ?? allServices.find(s => s.uuid.toLowerCase() === CN1);
        ss2 = ss2 ?? allServices.find(s => s.uuid.toLowerCase() === CN2);
      } catch (e) {
        console.warn('Bluetooth: getPrimaryServices() fallback failed', e);
      }
    }

    if (!ss1 || !ss2) {
      throw new Error(
        'Missing required Chessnut services. Need CN1=' +
          CN1 +
          ' and CN2=' +
          CN2 +
          '. Got=' +
          services.map(s => s.uuid).join(', ')
      );
    }

    console.log('Bluetooth: Fetching characteristics...');
    const boardDataChar = await withTimeout(
      ss1.getCharacteristic(CH_BOARD_DATA),
      7000,
      'getCharacteristic boardData'
    );
    const confirmChar = await withTimeout(
      ss2.getCharacteristic(CH_CONFIRM),
      7000,
      'getCharacteristic confirm'
    );
    this.writeChar = await withTimeout(
      ss2.getCharacteristic(CH_WRITE),
      7000,
      'getCharacteristic write'
    );

    console.log('Bluetooth: boardDataChar=' + boardDataChar.uuid);
    console.log('Bluetooth: confirmChar=' + confirmChar.uuid);
    console.log('Bluetooth: writeChar=' + this.writeChar.uuid);

    // Wait for confirmation 0x23 0x01 0x00 after init command
    const expectedConfirm = new Uint8Array([0x23, 0x01, 0x00]);
    let confirmResolve: (() => void) | null = null;
    const confirmPromise = new Promise<void>(resolve => {
      confirmResolve = resolve;
    });

    const onConfirm = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic | null;
      const dv = target?.value;
      if (!dv) return;
      const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      console.log('Bluetooth: confirm notify: ' + bytesToHex(bytes));

      if (
        bytes.length >= 3 &&
        bytes[0] === expectedConfirm[0] &&
        bytes[1] === expectedConfirm[1] &&
        bytes[2] === expectedConfirm[2]
      ) {
        confirmResolve?.();
        confirmResolve = null;
      }
    };

    const onBoardData = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic | null;
      const dv = target?.value;
      if (!dv) return;
      const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);

      // Documented: 38 bytes, prefix 0x01 0x24 indicates position signal
      if (bytes.length === 38 && isPrefix(bytes, [0x01, 0x24])) {
        const hex = bytesToHex(bytes);
        const brd = decodeHex(hex);
        if (brd) {
          onBoard(brd);
        } else {
          console.log('Bluetooth: could not decode frame ');
        }
      } else {
        console.log('Bluetooth: data(' + bytes.length + ') ' + bytesToHex(bytes));
      }
    };

    confirmChar.addEventListener('characteristicvaluechanged', onConfirm);
    boardDataChar.addEventListener('characteristicvaluechanged', onBoardData);

    console.log('Bluetooth: starting notifications...');
    if (confirmChar.properties.notify) {
      try {
        await withTimeout(confirmChar.startNotifications(), 5000, 'confirmChar.startNotifications');
        this.subscribed.push({ char: confirmChar, listener: onConfirm });
      } catch (e) {
        console.warn('Bluetooth: Failed to start notifications on confirmChar', e);
      }
    } else {
      console.warn('Bluetooth: confirmChar does not support notifications');
    }

    if (boardDataChar.properties.notify) {
      try {
        await withTimeout(
          boardDataChar.startNotifications(),
          5000,
          'boardDataChar.startNotifications'
        );
        this.subscribed.push({ char: boardDataChar, listener: onBoardData });
      } catch (e) {
        console.warn('Bluetooth: Failed to start notifications on boardDataChar', e);
      }
    } else {
      console.warn('Bluetooth: boardDataChar does not support notifications');
    }

    console.log('Bluetooth: Notifications started for confirm + board data');

    // Send init command (0x21 0x01 0x00) to write characteristic
    const initCmd = new Uint8Array([0x21, 0x01, 0x00]);
    console.log('Bluetooth: sending init: ' + bytesToHex(initCmd));
    if (this.writeChar.properties.writeWithoutResponse) {
      await withTimeout(
        this.writeChar.writeValueWithoutResponse(initCmd),
        5000,
        'writeValueWithoutResponse init'
      );
    } else {
      await withTimeout(this.writeChar.writeValue(initCmd), 5000, 'writeValue init');
    }

    try {
      await withTimeout(confirmPromise, 3000, 'init confirmation (0x23 0x01 0x00)');
      console.log('Bluetooth: init confirmed');
    } catch (e) {
      console.warn('Bluetooth: init confirmation not received (board may still stream):', e);
      // no hard-fail: some firmwares might not confirm but still stream
    }

    console.log('Bluetooth: connected and listening (board should send data ~every 200ms)');
  }

  async detach(): Promise<void> {
    for (const { char, listener } of this.subscribed) {
      try {
        char.removeEventListener('characteristicvaluechanged', listener);
      } catch {
        // ignore
      }
      try {
        await char.stopNotifications();
      } catch {
        // ignore
      }
    }
    this.subscribed = [];
    this.writeChar = null;
  }

  async showMove(from: number, to: number): Promise<void> {
    const grid = [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
    writeBit(from, grid);
    writeBit(to, grid);
    await this.setLeds(grid, 'set Leds' + from.toString());
  }

  async clearLeds(): Promise<void> {
    const grid = [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
    await this.setLeds(grid, 'clear Leds');
  }

  async beep(cue: EboardCue): Promise<void> {
    const preset = BEEP_PRESETS[cue];
    const beepCommand = new Uint8Array([
      0x0b, // Command header
      0x04, // Length of data following the header
      preset.frequency >> 8, // Frequency High Byte
      preset.frequency & 0xff, // Frequency Low Byte
      preset.duration >> 8, // Duration High Byte
      preset.duration & 0xff, // Duration Low Byte
    ]);
    const writer = this.writeChar;
    if (writer) {
      try {
        console.log('BLE Sound:' + preset.label);
        await withTimeout(writer.writeValue(beepCommand), 1000, preset.label);
      } catch (e) {
        console.warn('BLE Sound failed', e);
      }
    }
  }

  private async setLeds(grid: number[], label: string) {
    const cmd = new Uint8Array([0x0a, 0x08, ...grid]);
    const writer = this.writeChar;
    if (writer) {
      try {
        await withTimeout(writer.writeValue(cmd), 1000, label);
      } catch (e) {
        console.warn('Write LEDs failed', e);
      }
    }
  }
}
