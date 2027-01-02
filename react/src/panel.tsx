import React from 'react';
import { DashboardService } from '../../core/service/dashboard.service';
import { observer } from 'mobx-react';
import { historyService, playService } from '../../core/service/index.service';
import { PanelEdit } from './panel-edit';
import { EditService } from '../../core/service/edit.service';
import { PanelLog } from './panel-log';
import { PanelHist } from './panel-hist';

export const Panel = observer(
  ({ dashboard, edit }: { dashboard: DashboardService; edit: EditService }) => {
    switch (dashboard.activePage) {
      case 'edit':
        return <PanelEdit edit={edit} />;
      case 'hist':
        return <PanelHist history={historyService} />;
      default:
        return <PanelLog play={playService} history={historyService} />;
    }
  }
);
