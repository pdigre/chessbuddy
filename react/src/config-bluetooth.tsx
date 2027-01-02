import React from 'react';
import { ConfigService } from '../../core/service/config.service';
import { observer } from 'mobx-react';
import { MdBluetoothConnected } from 'react-icons/md';
import { action } from 'mobx';
import { ConfigButton, ConfigSelect, ConfigText } from './config-widgets';
import { bluetoothService } from '../../core/service/index.service';

export const ConfigBluetooth = observer(({ config }: { config: ConfigService }) => {
  const item = config.bt;
  const drivers = bluetoothService.getDrivers().map(d => d.name);

  return (
    <div className="w-[800px] h-[400px] flex flex-col text-center [&>div]:text-left">
      <div>
        <ConfigSelect label="Ble Driver" id="driver" choices={drivers} item={item} />
      </div>
      <div>&nbsp;</div>
      <div>
        <ConfigText item={item} label="Slide Delay (ms)" id="slideDelay" />
      </div>
      <div>&nbsp;</div>
      <div className="[&>button]:mx-2">
        <ConfigButton
          onClick={action(bluetoothService.connect)}
          label="Connect"
          icon={<MdBluetoothConnected />}
        />
        <ConfigButton
          onClick={action(bluetoothService.hardReset)}
          label="Hard Reset"
          icon={<MdBluetoothConnected />}
          outline={true}
        />
        <ConfigButton
          onClick={action(bluetoothService.copyBoard)}
          label="Copy Board"
          icon={<MdBluetoothConnected />}
          outline={true}
        />
      </div>
    </div>
  );
});
