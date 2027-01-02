import React, { MouseEvent, useRef } from 'react';
import { Human } from '../../core/model/human';
import { ConnectService } from '../../core/service/connect.service';
import { observer } from 'mobx-react';
import { historyService } from '../../core/service/index.service';
import { MdDownload, MdOnlinePrediction, MdUpload } from 'react-icons/md';
import { ConfigService, ListType } from '../../core/service/config.service';
import { ConfigListButtons, ConfigListTable, ConfigPopup } from './config-lists';
import { ConfigButton, ConfigText } from './config-widgets';

export const ConfigHuman = observer(
  ({ config, connect }: { config: ConfigService; connect: ConnectService }) => {
    const { type, item, hasSelect, show, onSave, onSelect, cursor, items } = config.getListLogic(
      ListType.Human
    );

    const uploadRef = useRef<HTMLInputElement>(null);
    const canSync = hasSelect && connect.canConnect(item as Human);

    const downloadPlayerAction = (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      historyService.exportPlayerFile(item.getName());
    };

    const uploadPlayerAction = (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      uploadRef.current?.click();
    };

    const connectPlayerAction = (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      connect.connectAction(item as Human);
    };

    return (
      <div className="w-[800px] h-[400px] flex flex-col text-center [&>div]:text-left">
        <ConfigListTable onSelect={onSelect} cursor={cursor} items={items} />
        <input
          type="file"
          className="hidden"
          multiple={false}
          accept=".txt,text/plain"
          onChange={e => historyService.uploadFilesHistory(e.currentTarget?.files)}
          ref={uploadRef}
        />
        <ConfigListButtons type={type}>
          <ConfigButton
            onClick={downloadPlayerAction}
            label="Download"
            icon={<MdDownload />}
            disabled={!hasSelect}
          />
          <ConfigButton
            onClick={uploadPlayerAction}
            label="Upload"
            icon={<MdUpload />}
            disabled={!hasSelect}
          />
          <ConfigButton
            onClick={connectPlayerAction}
            label={connect.connectLabel}
            icon={<MdOnlinePrediction />}
            disabled={!canSync}
          />
        </ConfigListButtons>
        <ConfigPopup show={show} type={type} onSave={onSave}>
          <div className="[&>button]:mx-2 [&>div]:mx-2 mt-3">
            <ConfigText item={item} label="Name" id="name" />
            <ConfigText item={item} label="Email" id="email" />
          </div>
        </ConfigPopup>
      </div>
    );
  }
);
