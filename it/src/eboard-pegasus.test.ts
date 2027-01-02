import { afterEach, beforeEach, describe, expect, jest, test } from 'bun:test';
import { SQUARES, type Square } from 'chess.js';
import { runInAction } from 'mobx';
import { FEN } from '../../core/model/fen';
import {
  bluetoothService,
  configService,
  eboardService,
  playService,
} from '../../core/service/index.service';
import { PegasusDriver } from '../../core/service/pegasus.driver';
import {
  CMD_BOARD_DUMP,
  CMD_DEVKEY,
  CMD_DEVKEY_STATE,
  CMD_LEDS_OFF,
  CMD_RESET,
  CMD_UPDATE_BOARD,
  MSG_BOARD_DUMP,
  MSG_DEVKEY_STATE,
  MSG_FIELD_UPDATE,
  PEGASUS_NOTIFY_CHAR_UUID,
  PEGASUS_SERVICE_UUID,
  PEGASUS_WRITE_CHAR_UUID,
  encodePegasusLeds,
} from '../../core/service/pegasus.util';
import { createCoreHarness } from './harness';

const sq = (name: Square) => SQUARES.indexOf(name);

function makeFrame(type: number, payload: number[]): Uint8Array {
  const totalLen = 3 + payload.length;
  return new Uint8Array([type, (totalLen >> 7) & 0x7f, totalLen & 0x7f, ...payload]);
}

function boardDumpFrame(fen: string): Uint8Array {
  const brd = FEN.fen2brd(fen);
  const payload: number[] = [];
  for (let i = 0; i < 64; i++) {
    payload.push(brd.charAt(i) === ' ' ? 0x00 : 0x01);
  }
  return makeFrame(MSG_BOARD_DUMP, payload);
}

function fieldUpdateFrame(square: Square, occupied: boolean): Uint8Array {
  return makeFrame(MSG_FIELD_UPDATE, [sq(square), occupied ? 0x01 : 0x00]);
}

function createMockPegasusBle() {
  const writes: Uint8Array[] = [];
  let notifyListener: ((event: Event) => void) | null = null;
  let requestedOptions: RequestDeviceOptions | undefined;

  const emitBytes = (bytes: Uint8Array) => {
    if (!notifyListener) return;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    notifyListener({ target: { value: dv } } as unknown as Event);
  };

  const writeChar = {
    uuid: PEGASUS_WRITE_CHAR_UUID,
    properties: { writeWithoutResponse: true, write: true },
    writeValueWithoutResponse: async (data: BufferSource) => {
      const view =
        data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const copy = new Uint8Array(view);
      writes.push(copy);
      // Respond automatically to DEVKEY_STATE request with accepted (1)
      if (copy.length === 1 && copy[0] === CMD_DEVKEY_STATE[0]) {
        queueMicrotask(() => emitBytes(makeFrame(MSG_DEVKEY_STATE, [1])));
      }
    },
    writeValue: async () => {},
  } as unknown as BluetoothRemoteGATTCharacteristic;

  const notifyChar = {
    uuid: PEGASUS_NOTIFY_CHAR_UUID,
    properties: { notify: true },
    addEventListener: (_type: string, listener: (event: Event) => void) => {
      notifyListener = listener;
    },
    removeEventListener: () => {
      notifyListener = null;
    },
    startNotifications: async () => notifyChar,
    stopNotifications: async () => notifyChar,
  } as unknown as BluetoothRemoteGATTCharacteristic;

  const service = {
    uuid: PEGASUS_SERVICE_UUID,
    getCharacteristic: async (uuid: string) => {
      if (uuid === PEGASUS_WRITE_CHAR_UUID) return writeChar;
      if (uuid === PEGASUS_NOTIFY_CHAR_UUID) return notifyChar;
      throw new Error('Unknown characteristic: ' + uuid);
    },
  } as unknown as BluetoothRemoteGATTService;

  const server = {
    getPrimaryService: async (uuid: string) => {
      if (uuid === PEGASUS_SERVICE_UUID) return service;
      throw new Error('Unknown service: ' + uuid);
    },
  } as unknown as BluetoothRemoteGATTServer;

  const device = {
    id: 'dgt-pegasus-1',
    name: 'DGT_PEGASUS',
    gatt: {
      connected: false,
      connect: async () => server,
      disconnect: () => {},
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as BluetoothDevice;

  const bluetooth = {
    getDevices: async () => [],
    requestDevice: async (opts: RequestDeviceOptions) => {
      requestedOptions = opts;
      return device;
    },
  };

  return {
    writes,
    emitBytes,
    bluetooth,
    getRequestedOptions: () => requestedOptions,
  };
}

async function flushMicrotasks(turns = 5) {
  for (let i = 0; i < turns; i++) {
    await Promise.resolve();
  }
}

function setPosition(fen: string) {
  runInAction(() => {
    playService.log = [];
    playService.fen = fen;
    playService.run();
  });
  eboardService.reset();
}

describe('DGT Pegasus BLE driver integration', () => {
  let h: ReturnType<typeof createCoreHarness>;
  let prevNavigator: typeof globalThis.navigator;
  let prevSettle: number;
  let pegasusDriver: PegasusDriver;
  let mock: ReturnType<typeof createMockPegasusBle>;

  beforeEach(async () => {
    jest.useFakeTimers();
    h = createCoreHarness();
    prevNavigator = globalThis.navigator;
    prevSettle = bluetoothService.connectSettleMs;
    bluetoothService.connectSettleMs = 0;

    pegasusDriver = bluetoothService.getDrivers().find(d => d.id === 'pegasus') as PegasusDriver;
    expect(pegasusDriver).toBeDefined();
    pegasusDriver.initWriteDelayMs = 0;

    mock = createMockPegasusBle();
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { bluetooth: mock.bluetooth },
    });

    configService.bt.driver = 'DGT Pegasus';
    await bluetoothService.connect();
  });

  afterEach(async () => {
    await bluetoothService.disconnect();
    bluetoothService.connectSettleMs = prevSettle;
    pegasusDriver.initWriteDelayMs = 40;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: prevNavigator,
    });
    h.dispose();
    jest.useRealTimers();
  });

  test('connects using DGT_ filter, sends full init handshake, and ignores locked 0x7f dumps', () => {
    const opts = mock.getRequestedOptions() as {
      filters: BluetoothLEScanFilter[];
      optionalServices: BluetoothServiceUUID[];
    };
    expect(opts.filters).toEqual([{ namePrefix: 'DGT_' }]);
    expect(opts.optionalServices).toEqual([PEGASUS_SERVICE_UUID]);
    expect(bluetoothService.getActiveDriver()?.id).toBe('pegasus');
    expect(bluetoothService.getActiveDriver()?.name).toBe('DGT Pegasus');

    expect(mock.writes.map(w => Array.from(w))).toEqual([
      Array.from(CMD_RESET),
      Array.from(CMD_DEVKEY),
      Array.from(CMD_DEVKEY_STATE),
      Array.from(CMD_UPDATE_BOARD),
      Array.from(CMD_BOARD_DUMP),
    ]);

    // Locked 0x7f dump is ignored without clearing LEDs
    mock.writes.length = 0;
    mock.emitBytes(makeFrame(MSG_BOARD_DUMP, new Array<number>(64).fill(0x7f)));
    expect(mock.writes).toHaveLength(0);
  });

  test('sliding move, bot reply with LEDs, and physical capture work end-to-end over Pegasus BLE frames', async () => {
    h.mockBot('Stockfish easy', [{ from: 'd7', to: 'd5' }]);
    configService.game.black = 'Stockfish easy';
    playService.initBots();

    // Deliver starting position BOARD_DUMP in 20-byte MTU chunks
    const startDump = boardDumpFrame(FEN.NEW_GAME);
    mock.writes.length = 0;
    for (let i = 0; i < startDump.length; i += 20) {
      mock.emitBytes(startDump.slice(i, i + 20));
    }
    await flushMicrotasks();
    expect(mock.writes.map(w => Array.from(w))).toContainEqual(Array.from(CMD_LEDS_OFF));

    // White slides pawn e2 -> e3 -> e4 under slideDelay
    mock.writes.length = 0;
    mock.emitBytes(fieldUpdateFrame('e2', false));
    mock.emitBytes(fieldUpdateFrame('e3', true));
    jest.advanceTimersByTime(300);
    expect(playService.log).toEqual([]);

    mock.emitBytes(fieldUpdateFrame('e3', false));
    mock.emitBytes(fieldUpdateFrame('e4', true));
    await flushMicrotasks();

    // White e4 committed + bot replied d5 + LEDs shown for both moves
    expect(playService.log).toEqual(['e4', 'd5']);
    expect(mock.writes.map(w => Array.from(w))).toContainEqual(
      Array.from(encodePegasusLeds([sq('d7'), sq('d5')]))
    );

    // Human physically mirrors bot's move d7 -> d5; LEDs clear once synced
    mock.writes.length = 0;
    mock.emitBytes(fieldUpdateFrame('d7', false));
    await flushMicrotasks();
    expect(mock.writes).toHaveLength(0);
    mock.emitBytes(fieldUpdateFrame('d5', true));
    await flushMicrotasks();
    expect(mock.writes.map(w => Array.from(w))).toContainEqual(Array.from(CMD_LEDS_OFF));

    // Human captures exd5 (lift e4, remove d5, place on d5)
    mock.emitBytes(fieldUpdateFrame('e4', false));
    expect(playService.log).toEqual(['e4', 'd5']);
    mock.emitBytes(fieldUpdateFrame('d5', false));
    expect(playService.log).toEqual(['e4', 'd5']);
    mock.emitBytes(fieldUpdateFrame('d5', true));

    expect(playService.log).toEqual(['e4', 'd5', 'exd5']);
  });

  test('castling, en passant, and promotion work via Pegasus FIELD_UPDATE frames', () => {
    // 1. White kingside castling
    const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    setPosition(castleFen);
    mock.emitBytes(boardDumpFrame(castleFen));

    mock.emitBytes(fieldUpdateFrame('e1', false));
    mock.emitBytes(fieldUpdateFrame('g1', true));
    expect(playService.log).toEqual([]);
    mock.emitBytes(fieldUpdateFrame('h1', false));
    mock.emitBytes(fieldUpdateFrame('f1', true));
    expect(playService.log).toEqual(['O-O']);

    // 2. White en passant (e5xd6)
    const epFen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    setPosition(epFen);
    mock.emitBytes(boardDumpFrame(epFen));

    mock.emitBytes(fieldUpdateFrame('e5', false));
    mock.emitBytes(fieldUpdateFrame('d6', true));
    expect(playService.log).toEqual([]);
    mock.emitBytes(fieldUpdateFrame('d5', false));
    expect(playService.log).toEqual(['exd6']);

    // 3. White pawn promotion (auto-queens on occupancy-only board)
    const promoFen = '8/P6k/8/8/8/8/8/4K3 w - - 0 1';
    setPosition(promoFen);
    mock.emitBytes(boardDumpFrame(promoFen));

    mock.emitBytes(fieldUpdateFrame('a7', false));
    mock.emitBytes(fieldUpdateFrame('a8', true));
    expect(playService.log).toEqual(['a8=Q']);
  });
});
