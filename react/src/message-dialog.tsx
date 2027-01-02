import React, { JSX } from 'react';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { observer } from 'mobx-react';
import { MessageContent, MessageIcon, MessageService } from '../../core/service/message.service';
import {
  FaChessQueen,
  FaChessRook,
  FaChessKnight,
  FaChessBishop,
  FaChessKing,
  FaRegHandshake,
} from 'react-icons/fa';
import { MdCheck, MdCancel } from 'react-icons/md';
import { ConfigButton } from './config-widgets';

const ICONS: Record<MessageIcon, JSX.Element> = {
  check: <MdCheck />,
  cancel: <MdCancel />,
  queen: <FaChessQueen />,
  rook: <FaChessRook />,
  knight: <FaChessKnight />,
  bishop: <FaChessBishop />,
  'king-white': <FaChessKing className="text-white" />,
  'king-black': <FaChessKing className="text-black" />,
  draw: <FaRegHandshake />,
};

function renderContent(content: MessageContent) {
  switch (content.kind) {
    case 'about':
      return (
        <div>
          {content.description}
          <ul>
            {content.links.map(link => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      );
    case 'end':
      return (
        <div className="text-3xl">
          {content.heading}
          <img src={content.imageSrc} alt={content.heading} />
        </div>
      );
    case 'text':
      return <span>{content.text}</span>;
  }
}

export const MessageDialog = observer(({ message }: { message: MessageService }) => {
  const active = message.activeMessage;
  return (
    <Dialog
      aria-labelledby="message"
      open={message.show && active !== null}
      onClose={message.closeAction}
      className="text-center text-lg">
      <DialogTitle id="message">{active?.title ?? ''}</DialogTitle>
      <DialogContent>
        <DialogContentText>{active ? renderContent(active.content) : null}</DialogContentText>
      </DialogContent>
      <DialogActions>
        {active?.buttons.map(btn => (
          <ConfigButton
            key={btn.name}
            onClick={() => message.respondAction(btn.name)}
            label={btn.label}
            icon={btn.icon ? ICONS[btn.icon] : undefined}
          />
        ))}
      </DialogActions>
    </Dialog>
  );
});
