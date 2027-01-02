import { action } from 'mobx';
import { FEN } from '../model/fen';
import { BleBoardDriver, EboardCue, withTimeout } from './ble.driver';
import { ChessnutDriver } from './chessnut.driver';
import { PegasusDriver } from './pegasus.driver';
import { configService, eboardService } from './index.service';

export type { BleBoardDriver, EboardCue } from './ble.driver';

export class BluetoothService {
  connectSettleMs = 300;
  retryDelayMs = 700;

  private drivers: BleBoardDriver[];
  private activeDriver: BleBoardDriver | null = null;
  private activeDevice: BluetoothDevice | null = null;
  private disconnectHandler?: () => void;

  constructor(drivers: BleBoardDriver[] = [new ChessnutDriver(), new PegasusDriver()]) {
    this.drivers = [...drivers];
  }

  registerDriver = (driver: BleBoardDriver) => {
    const idx = this.drivers.findIndex(d => d.id === driver.id);
    if (idx >= 0) {
      this.drivers[idx] = driver;
    } else {
      this.drivers.push(driver);
    }
  };

  unregisterDriver = (id: string) => {
    this.drivers = this.drivers.filter(d => d.id !== id);
  };

  getDrivers = (): readonly BleBoardDriver[] => this.drivers;

  getDriverNames = (): string[] => this.drivers.map(d => d.name);

  getActiveDriver = (): BleBoardDriver | null => this.activeDriver;

  private getCandidateDrivers(): readonly BleBoardDriver[] {
    const selectedId = configService.bt.driver;
    if (!selectedId) {
      return this.drivers;
    }
    const selected = this.drivers.find(d => d.name === selectedId || d.id === selectedId);
    return selected ? [selected] : [];
  }

  private findDriver(device: BluetoothDevice): BleBoardDriver | undefined {
    return this.getCandidateDrivers().find(d => d.matches(device));
  }

  hardReset = async () => {
    // Force disconnect + small pause + reconnect. Helps recover from macOS/CoreBluetooth getting stuck.
    await this.disconnect();
    await new Promise<void>(r => setTimeout(r, 1200));
    await this.connect();
  };

  disconnect = async () => {
    try {
      if (this.activeDriver) {
        try {
          await this.activeDriver.detach();
        } catch {
          // ignore
        }
        this.activeDriver = null;
      }

      if (this.activeDevice && this.disconnectHandler) {
        try {
          this.activeDevice.removeEventListener('gattserverdisconnected', this.disconnectHandler);
        } catch {
          // ignore
        }
      }
      if (this.activeDevice?.gatt?.connected) {
        this.activeDevice.gatt.disconnect();
      }
      this.activeDevice = null;
      this.disconnectHandler = undefined;
      eboardService.reset();

      console.log('Bluetooth: disconnected');
    } catch (e) {
      console.warn('Bluetooth: disconnect() failed', e);
    }
  };

  connect = async () => {
    // Ensure a clean slate per connect attempt (refreshes/hot reloads can otherwise stack listeners)
    await this.disconnect();

    try {
      const device = await this.chooseBtDevice();
      const driver = this.findDriver(device);
      if (!driver) {
        console.error('Bluetooth: No driver registered for device: ' + (device.name || device.id));
        return;
      }

      this.activeDevice = device;

      if (!device.gatt) {
        console.error('Bluetooth: Device has no GATT server');
        return;
      }

      this.disconnectHandler = () => {
        console.warn('Bluetooth: GATT server disconnected');
      };
      device.addEventListener('gattserverdisconnected', this.disconnectHandler);

      // Connect + attach with retries (macOS BLE sometimes hangs on service discovery after refresh)
      for (let attempt = 1; attempt <= 3; attempt++) {
        console.log('Bluetooth: Connect/discover attempt ' + attempt + '/3');

        if (device.gatt.connected) {
          console.log('Bluetooth: Already connected, forcing disconnect before retry');
          try {
            device.gatt.disconnect();
          } catch {
            // ignore
          }
          if (this.connectSettleMs > 0) {
            await new Promise<void>(r => setTimeout(r, this.connectSettleMs));
          }
        }

        const server = await withTimeout(device.gatt.connect(), 8000, 'gatt.connect');
        console.log('Bluetooth: Connected to GATT server');

        // Some BLE stacks need a beat after connection before service discovery becomes reliable.
        if (this.connectSettleMs > 0) {
          await new Promise<void>(resolve => setTimeout(resolve, this.connectSettleMs));
        }

        try {
          await driver.attach(server, brd => eboardService.onBoardUpdate(brd));
          this.activeDriver = driver;
          console.log('Bluetooth: Ready with driver=' + driver.id);
          return;
        } catch (e) {
          console.warn('Bluetooth: Driver attach failed for ' + driver.id + '; retrying...', e);
          try {
            await driver.detach();
          } catch {
            // ignore
          }
          try {
            device.gatt.disconnect();
          } catch {
            // ignore
          }
          await new Promise<void>(r => setTimeout(r, this.retryDelayMs));
        }
      }

      console.error('Bluetooth: Failed to connect after 3 attempts');
    } catch (error) {
      console.error('Bluetooth Error:', error);
    }
  };

  moveLeds = async (move: number[]) => {
    await this.activeDriver?.showMove(move[0], move[1]);
  };

  clearLeds = async () => {
    await this.activeDriver?.clearLeds();
  };

  copyBoard = action(() => {
    eboardService.copyBoard();
  });

  beep = async (cue: EboardCue) => {
    await this.activeDriver?.beep(cue);
  };

  signalMove = (move: number[]) => {
    this.moveLeds(move).then(() => {
      this.beep('move');
    });
  };

  signalIllegal = () => {
    this.beep('illegal');
  };

  botMove = async (fen: string, from: number, to: number) => {
    eboardService.setExpectedBoard(FEN.fen2brd(fen));
    await this.moveLeds([from, to]).then(() => {
      this.beep('bot');
    });
  };

  humanMove = async (fen: string, from: number, to: number) => {
    eboardService.setExpectedBoard(FEN.fen2brd(fen));
    await this.moveLeds([from, to]).then(() => {
      this.beep('bot');
    });
  };

  private async chooseBtDevice(): Promise<BluetoothDevice> {
    const candidates = this.getCandidateDrivers();
    if (candidates.length === 0) {
      throw new Error('No driver registered for BLE driver: ' + configService.bt.driver);
    }

    const bt = navigator.bluetooth as Bluetooth & {
      getDevices?: () => Promise<BluetoothDevice[]>;
    };

    // If the user has already granted access to a supported board, reconnect without showing the picker.
    try {
      if (bt.getDevices) {
        const devices = await bt.getDevices();
        const existing = devices.find(d => this.findDriver(d) !== undefined);
        if (existing) return existing;
      }
    } catch {
      // getDevices not supported or not permitted yet; fall back to requestDevice
    }

    const filters = candidates.flatMap(d => d.filters);
    const optionalServices = Array.from(new Set(candidates.flatMap(d => d.optionalServices)));

    return await navigator.bluetooth.requestDevice({
      filters,
      optionalServices,
    });
  }
}
