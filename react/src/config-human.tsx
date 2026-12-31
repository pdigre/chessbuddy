import React, { MouseEvent, useEffect, useRef, useState } from 'react';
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
    const [isOnline, setIsOnline] = useState(
      typeof navigator !== 'undefined' ? navigator.onLine : true
    );
    const hasEmail = hasSelect && (item as Human).email;

    useEffect(() => {
      const handleOnline = () => setIsOnline(true);
      const handleOffline = () => setIsOnline(false);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }, []);

    const downloadPlayerAction = (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      const name = item.getName();
      const downtext = historyService.downloadPlayerAction(name);
      const data = new Blob([downtext], { type: 'text/plain' });
      const alink = document.createElement('a');
      alink.href = window.URL.createObjectURL(data);
      alink.download = name + '.txt';
      alink.click();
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
        <a className="hidden" download="games.txt">
          download it
        </a>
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
            label={isOnline ? 'Update' : 'Update (Offline)'}
            icon={<MdOnlinePrediction />}
            disabled={!hasEmail || !isOnline}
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
