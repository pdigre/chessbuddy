import React, { MouseEvent } from 'react';
import { observer } from 'mobx-react';
import { dashboardService } from '../../core/service/index.service';
import { HistoryService } from '../../core/service/history.service';
import { PlayService } from '../../core/service/play.service';
import { GridWidget } from './main-widgets';

export const PanelLog = observer(
  ({ play, history }: { play: PlayService; history: HistoryService }) => {
    const logClickAction = (event: MouseEvent<HTMLTableElement>) => {
      event.preventDefault();
      const id = Number.parseInt((event.target as HTMLTableCellElement).id);
      if (!Number.isNaN(id)) {
        play.toggleLogMarkAction(id);
      }
    };

    const viewLog = history.getLogViewRows().map(row => (
      <tr
        key={row.moveNumber}
        className="[&td]:p-[2px] [&td]:text-left [&td]:text-lg dark:text-white">
        <td className="w-5">
          <span className="text-red-900 text-sm dark:text-red-200">{row.moveNumber}</span>
        </td>
        {row.cells.map(cell => (
          <td
            id={cell.index.toString()}
            key={cell.index.toString()}
            className={
              'w-30 p-[2px] text-center text-lg dark:text-white' +
              (cell.isMarked ? ' bg-green-300' : '')
            }>
            {cell.san}
          </td>
        ))}
      </tr>
    ));

    return (
      <GridWidget onClickAction={logClickAction} scroll={dashboardService.shouldAutoScrollLog}>
        {viewLog}
      </GridWidget>
    );
  }
);
