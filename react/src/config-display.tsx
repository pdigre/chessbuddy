import React from 'react';
import { ConfigService } from '../../core/service/config.service';
import { observer } from 'mobx-react';
import { MdRotateRight } from 'react-icons/md';
import { ConfigBoolean, ConfigButton } from './config-widgets';
import { renderingService } from '../../core/service/index.service';

export const ConfigDisplay = observer(({ config }: { config: ConfigService }) => {
  return (
    <div className="w-[800px] h-[400px] flex flex-col text-center [&>div]:text-left">
      {config.getDisplayToggles().map(toggle => (
        <ConfigBoolean key={toggle.id} item={toggle.item} id={toggle.id} label={toggle.label} />
      ))}
      <ConfigButton
        onClick={renderingService.rotateAction}
        label="Rotate chessboard"
        icon={<MdRotateRight />}
      />
    </div>
  );
});
