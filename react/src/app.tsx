import React from 'react';
import { observer } from 'mobx-react';
import { action } from 'mobx';

// MUI Imports
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// Icons
import { MdRefresh } from 'react-icons/md';

// App Services
import {
  editService,
  renderingService,
  playService,
  analyzerService,
  messageService,
  mediaService,
  dashboardService,
  historyService,
  configService,
} from '../../core/service/index.service';
import type { RenderingService } from '../../core/service/rendering.service';

// App Components
import { Mp4dialog } from './mp4dialog';
import { ConfigDialog } from './config-dialog';
import { MessageDialog } from './message-dialog';
import { Board } from './board';
import { CP, FenInfo, PlayerInfoBar } from './app-widgets';
import { PanelButtonbar } from './panel-buttonbar';
import { Panel } from './panel';

// Theming
import { lightTheme, darkTheme } from './theme';

// A new sub-component for the right-hand / bottom panel to improve structure.
// It can be moved to its own file for better organization.
const SidePanel = observer(({ rendering }: { rendering: RenderingService }) => {
  const version = messageService.getVersion();

  // Extracting handlers makes the JSX cleaner and preserves the MobX action wrapping.
  const handleAboutClick = action(() => messageService.standard('about'));
  const handlePlayAll = action(mediaService.playAllAction);
  const handleCycleScreen = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    rendering.cycleScreenAction();
  };

  return (
    <div className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden text-center">
      <h3 className="h-8 text-lg dark:text-white flex flex-row items-center justify-center gap-3 px-2 shrink-0">
        <span onClick={handleAboutClick} className="cursor-pointer text-xl whitespace-nowrap">
          ChessBuddy {version}
        </span>
        <MdRefresh className="cursor-pointer text-lg shrink-0" onClick={handlePlayAll} />
        <a href="wc.html" className="underline">
          react
        </a>
        {rendering.canCycleScreen && (
          <a href="#screen" onClick={handleCycleScreen} className="cursor-pointer underline">
            {rendering.screenMode}
          </a>
        )}
      </h3>
      <div className="shrink-0">
        <PanelButtonbar edit={editService} dashboard={dashboardService} history={historyService} />
      </div>
      <div className="shrink-0">
        <FenInfo play={playService} />
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        <Panel dashboard={dashboardService} edit={editService} />
      </div>
    </div>
  );
});

export const ChessBuddy = observer(({ rendering }: { rendering: RenderingService }) => {
  const { width, height } = rendering.getSize();
  const isSimulatedFrame = rendering.canCycleScreen && rendering.screenMode !== 'full';
  const style: React.CSSProperties = {
    width: `${width}px`,
    height: `${height}px`,
    outline: isSimulatedFrame ? '2px solid rgba(100, 116, 139, 0.7)' : undefined,
  };

  const boardColumn = (
    <div
      className={
        rendering.isVertical
          ? 'flex flex-col flex-1 min-w-0 items-center'
          : 'flex flex-col shrink-0'
      }>
      <PlayerInfoBar isTop={true} play={playService} />
      <Board edit={editService} rendering={rendering} config={configService} />
      <PlayerInfoBar isTop={false} play={playService} />
    </div>
  );

  return (
    <ThemeProvider theme={rendering.darkTheme ? darkTheme : lightTheme}>
      <CssBaseline />
      <div className={rendering.darkTheme ? 'dark' : 'light'}>
        <div
          className={
            'bg-green-100 dark:bg-green-900 border-0 flex m-0 p-0 overflow-hidden ' +
            (rendering.isVertical ? 'flex-col' : 'flex-row')
          }
          style={style}>
          {rendering.isVertical ? (
            <div className="flex flex-row shrink-0" style={{ height: `${rendering.cpHeight}px` }}>
              <CP analyzer={analyzerService} rendering={rendering} />
              {boardColumn}
            </div>
          ) : (
            <>
              <CP analyzer={analyzerService} rendering={rendering} />
              {boardColumn}
            </>
          )}
          <SidePanel rendering={rendering} />
        </div>
        {/* Dialogs are kept at the top level for proper stacking context */}
        <MessageDialog message={messageService} />
        <Mp4dialog mp4={mediaService} />
        <ConfigDialog config={configService} />
      </div>
    </ThemeProvider>
  );
});

const App: React.FC = () => <ChessBuddy rendering={renderingService} />;
export default App;
