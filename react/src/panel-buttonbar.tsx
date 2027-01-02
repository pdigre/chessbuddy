import React, { ReactElement } from 'react';
import { Button, ButtonGroup } from '@mui/material';
import { observer } from 'mobx-react';
import { playService, configService } from '../../core/service/index.service';
import {
  DashboardService,
  HistoryButtonState,
  PlayButtonState,
} from '../../core/service/dashboard.service';
import {
  MdInput,
  MdOutlineFolderOpen,
  MdOutlineHistory,
  MdPause,
  MdPlayArrow,
  MdSettings,
  MdUndo,
  MdEdit,
} from 'react-icons/md';
import { HistoryService } from '../../core/service/history.service';
import { EditService } from '../../core/service/edit.service';

const PanelButton = ({ children, onClick }: { children: ReactElement; onClick: () => void }) => (
  <Button
    className="h-14 flex-grow bg-green-700"
    sx={{ backgroundColor: 'darkgreen' }}
    onClick={onClick}
    variant="contained">
    {children}
  </Button>
);

const PLAY_ICONS: Record<PlayButtonState, ReactElement> = {
  undo: <MdUndo className="text-3xl" />,
  play: <MdPlayArrow className="text-3xl" />,
  pause: <MdPause className="text-3xl" />,
};

const HISTORY_ICONS: Record<HistoryButtonState, ReactElement> = {
  load: <MdInput className="text-3xl" />,
  edit: <MdEdit className="text-3xl" />,
  open: <MdOutlineFolderOpen className="text-3xl" />,
  history: <MdOutlineHistory className="text-3xl" />,
};

export const PanelButtonbar = observer(
  ({ dashboard }: { dashboard: DashboardService; edit: EditService; history: HistoryService }) => {
    const { playButtonState, historyButtonState } = dashboard.getPanelState();

    return (
      <ButtonGroup color="primary" aria-label="outlined primary button group" className="w-full">
        <PanelButton onClick={playService.playButtonAction}>
          {PLAY_ICONS[playButtonState]}
        </PanelButton>
        <PanelButton onClick={dashboard.toggleHistoryAction}>
          {HISTORY_ICONS[historyButtonState]}
        </PanelButton>
        <PanelButton onClick={configService.openConfigAction}>
          <MdSettings className="text-3xl" />
        </PanelButton>
      </ButtonGroup>
    );
  }
);
