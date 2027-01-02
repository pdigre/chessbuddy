import React, { ChangeEvent, MouseEvent, ReactElement } from 'react';
import { Box, Dialog, Tab, Tabs } from '@mui/material';
import { connectService, renderingService } from '../../core/service/index.service';
import { observer } from 'mobx-react';
import { CONFIG_TABS, ConfigService, ConfigTabKey } from '../../core/service/config.service';
import { FaChess, FaClock, FaConnectdevelop, FaRobot } from 'react-icons/fa';
import { MdMonitor, MdPeople } from 'react-icons/md';
import { ConfigHuman } from './config-human';
import { ConfigClock } from './config-clock';
import { ConfigBluetooth } from './config-bluetooth';
import { ConfigBot } from './config-bot';
import { ConfigDisplay } from './config-display';
import { ConfigGame } from './config-game';

const TAB_ICONS: Record<ConfigTabKey, ReactElement> = {
  game: <FaChess className="text-3xl" />,
  display: <MdMonitor className="text-3xl" />,
  human: <MdPeople className="text-3xl" />,
  bot: <FaRobot className="text-3xl" />,
  clock: <FaClock className="text-3xl" />,
  bluetooth: <FaConnectdevelop className="text-3xl" />,
};

const TabPanel = ({
  children,
  index,
  activeTab,
}: {
  children: ReactElement;
  index: number;
  activeTab: number;
}) => (
  <div
    role="tabpanel"
    hidden={activeTab !== index}
    id={`nav-tabpanel-${index}`}
    aria-labelledby={`nav-tab-${index}`}
    className="dark:bg-green-900 dark:text-white">
    <Box>{children}</Box>
  </div>
);

export const ConfigDialog = observer(({ config }: { config: ConfigService }) => {
  const handleChange = (_event: ChangeEvent<{}>, newValue: number) =>
    config.switchTabAction(newValue);

  const prevent = (event: MouseEvent<HTMLAnchorElement>) => event.preventDefault();

  const renderTabBody = (key: ConfigTabKey): ReactElement => {
    switch (key) {
      case 'game':
        return <ConfigGame config={config} />;
      case 'display':
        return <ConfigDisplay config={config} />;
      case 'human':
        return <ConfigHuman config={config} connect={connectService} />;
      case 'bot':
        return <ConfigBot config={config} />;
      case 'clock':
        return <ConfigClock config={config} />;
      case 'bluetooth':
        return <ConfigBluetooth config={config} />;
    }
  };

  return (
    <Dialog
      aria-labelledby="simple-dialog-title"
      open={config.showConfig}
      onClose={config.closeConfigAction}
      maxWidth="xl"
      className={'text-center text-xl'}>
      <Tabs
        value={config.showTab}
        onChange={handleChange}
        aria-label="Settings"
        variant={renderingService.isCompact ? 'scrollable' : 'fullWidth'}
        scrollButtons="auto">
        {CONFIG_TABS.map(tab => (
          <Tab
            key={tab.key}
            component="a"
            onClick={prevent}
            label={<div className="text-xl">{tab.label}</div>}
            icon={TAB_ICONS[tab.key]}
            iconPosition="start"
            id={`nav-tab-${tab.id}`}
          />
        ))}
      </Tabs>
      {CONFIG_TABS.map(tab => (
        <TabPanel key={tab.key} index={tab.id} activeTab={config.showTab}>
          {renderTabBody(tab.key)}
        </TabPanel>
      ))}
    </Dialog>
  );
});
