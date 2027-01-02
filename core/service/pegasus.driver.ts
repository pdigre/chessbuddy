import { BleBoardDriver, withTimeout } from './ble.driver';
import { eboardService, playService } from './index.service';
import {
  CMD_BOARD_DUMP,
  CMD_DEVKEY,
  CMD_DEVKEY_STATE,
  CMD_LEDS_OFF,
  CMD_RESET,
  CMD_UPDATE_BOARD,
  MSG_BATTERY_STATUS,
  MSG_BOARD_DUMP,
  MSG_DEVKEY_STATE,
  MSG_FIELD_UPDATE,
  OccupancyBoardTracker,
  PEGASUS_NOTIFY_CHAR_UUID,
  PEGASUS_SERVICE_UUID,
  PEGASUS_WRITE_CHAR_UUID,
  PegasusFrame,
  PegasusFrameParser,
  encodePegasusLeds,
  isLockedBoardDump,
  squareNameFromIndex,
} from './pegasus.util';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join(' ');
}

export class PegasusDriver implements BleBoardDriver {
  readonly id = 'pegasus';
  readonly name = 'DGT Pegasus';
  readonly filters: BluetoothLEScanFilter[] = [{ namePrefix: 'DGT_' }];
  readonly optionalServices: BluetoothServiceUUID[] = [PEGASUS_SERVICE_UUID];

  /** Delay between initialization writes (ms) so BLE GATT stacks do not drop back-to-back writes. */
  initWriteDelayMs = 40;
  /** How long to wait for devkey state confirmation before proceeding anyway. */
  devKeyConfirmTimeoutMs = 2000;

  private notifyChar: BluetoothRemoteGATTCharacteristic | null = null;
  private notifyListener: ((event: Event) => void) | null = null;
  private writeChar: BluetoothRemoteGATTCharacteristic | null = null;
  private writeQueue: Promise<void> = Promise.resolve();
  private parser = new PegasusFrameParser();
  private tracker = new OccupancyBoardTracker();

  matches(device: BluetoothDevice): boolean {
    const name = (device.name || '').toUpperCase();
    return name.startsWith('DGT_');
  }

  async attach(server: BluetoothRemoteGATTServer, onBoard: (brd: string) => void): Promise<void> {
    await this.detach();

    console.log('Pegasus: Fetching Nordic UART service: ' + PEGASUS_SERVICE_UUID);
    const service = await withTimeout(
      server.getPrimaryService(PEGASUS_SERVICE_UUID),
      7000,
      'getPrimaryService NUS'
    );

    const writeChar = await withTimeout(
      service.getCharacteristic(PEGASUS_WRITE_CHAR_UUID),
      7000,
      'getCharacteristic write'
    );
    const notifyChar = await withTimeout(
      service.getCharacteristic(PEGASUS_NOTIFY_CHAR_UUID),
      7000,
      'getCharacteristic notify'
    );

    this.writeChar = writeChar;
    this.notifyChar = notifyChar;
    this.parser.reset();
    this.tracker.reset();

    let devKeyResolve: ((accepted: boolean) => void) | null = null;
    const devKeyPromise = new Promise<boolean>(resolve => {
      devKeyResolve = resolve;
    });

    const handleFrame = (frame: PegasusFrame) => {
      switch (frame.type) {
        case MSG_BOARD_DUMP: {
          if (isLockedBoardDump(frame.payload)) {
            console.warn('Pegasus: Received locked board dump (0x7f) — devkey not yet accepted');
            return;
          }
          if (this.tracker.applyBoardDump(frame.payload)) {
            const brd = this.tracker.resolveBoard(
              playService.fen,
              eboardService.getExpectedBoard()
            );
            if (brd) {
              onBoard(brd);
            }
          }
          break;
        }
        case MSG_FIELD_UPDATE: {
          if (frame.payload.length < 2) return;
          const square = frame.payload[0];
          const pieceCode = frame.payload[1];
          const expected = eboardService.getExpectedBoard();
          const changed = this.tracker.applyFieldUpdate(
            square,
            pieceCode,
            expected === null ? playService.fen : undefined
          );
          if (changed) {
            console.log(
              'Pegasus: field ' +
                squareNameFromIndex(square) +
                ' -> ' +
                (pieceCode !== 0 ? 'occupied' : 'empty')
            );
            const brd = this.tracker.resolveBoard(playService.fen, expected);
            if (brd) {
              onBoard(brd);
            }
          }
          break;
        }
        case MSG_DEVKEY_STATE: {
          const accepted = frame.payload.length >= 1 && frame.payload[0] === 1;
          console.log('Pegasus: devkey accepted=' + accepted);
          devKeyResolve?.(accepted);
          devKeyResolve = null;
          break;
        }
        case MSG_BATTERY_STATUS: {
          if (frame.payload.length >= 1) {
            console.log('Pegasus: battery=' + frame.payload[0] + '%');
          }
          break;
        }
        default: {
          console.log(
            'Pegasus: frame 0x' + frame.type.toString(16) + ' ' + bytesToHex(frame.payload)
          );
          break;
        }
      }
    };

    this.notifyListener = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic | null;
      const dv = target?.value;
      if (!dv) return;
      const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
      const frames = this.parser.feed(bytes);
      for (const frame of frames) {
        handleFrame(frame);
      }
    };

    notifyChar.addEventListener('characteristicvaluechanged', this.notifyListener);
    await withTimeout(notifyChar.startNotifications(), 5000, 'notifyChar.startNotifications');
    console.log('Pegasus: Notifications started');

    // Initialization handshake: reset -> devkey -> check devkey state -> enable updates -> board dump
    await this.writePacket(CMD_RESET, 'reset');
    await this.paceInitWrite();
    await this.writePacket(CMD_DEVKEY, 'devkey');
    await this.paceInitWrite();
    await this.writePacket(CMD_DEVKEY_STATE, 'devkey-state');

    if (this.devKeyConfirmTimeoutMs > 0) {
      try {
        await withTimeout(devKeyPromise, this.devKeyConfirmTimeoutMs, 'devkey confirmation');
      } catch (e) {
        console.warn('Pegasus: devkey confirmation not received (continuing):', e);
      }
    }

    await this.writePacket(CMD_UPDATE_BOARD, 'update-board');
    await this.paceInitWrite();
    await this.writePacket(CMD_BOARD_DUMP, 'board-dump');

    console.log('Pegasus: Connected and listening');
  }

  async detach(): Promise<void> {
    if (this.notifyChar && this.notifyListener) {
      try {
        this.notifyChar.removeEventListener('characteristicvaluechanged', this.notifyListener);
      } catch {
        // ignore
      }
      try {
        await this.notifyChar.stopNotifications();
      } catch {
        // ignore
      }
    }
    this.notifyChar = null;
    this.notifyListener = null;
    this.writeChar = null;
    this.writeQueue = Promise.resolve();
    this.parser.reset();
    this.tracker.reset();
  }

  async showMove(from: number, to: number): Promise<void> {
    const cmd = encodePegasusLeds([from, to]);
    await this.writePacket(
      cmd,
      'showMove ' + squareNameFromIndex(from) + '-' + squareNameFromIndex(to)
    );
  }

  async clearLeds(): Promise<void> {
    await this.writePacket(CMD_LEDS_OFF, 'clearLeds');
  }

  async beep(): Promise<void> {
    // DGT Pegasus does not have an onboard speaker/buzzer.
  }

  private async paceInitWrite(): Promise<void> {
    if (this.initWriteDelayMs > 0) {
      await new Promise<void>(resolve => setTimeout(resolve, this.initWriteDelayMs));
    }
  }

  private writePacket(data: Uint8Array, label: string): Promise<void> {
    const run = async () => {
      const writer = this.writeChar;
      if (!writer) return;
      try {
        if (writer.properties?.writeWithoutResponse && writer.writeValueWithoutResponse) {
          await withTimeout(
            writer.writeValueWithoutResponse(data as BufferSource),
            2000,
            'Pegasus ' + label
          );
        } else {
          await withTimeout(writer.writeValue(data as BufferSource), 2000, 'Pegasus ' + label);
        }
      } catch (e) {
        console.warn('Pegasus: write failed (' + label + '):', e);
      }
    };
    this.writeQueue = this.writeQueue.then(run, run);
    return this.writeQueue;
  }
}
