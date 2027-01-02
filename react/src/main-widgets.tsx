import React, { MouseEvent, ReactNode, TouchEvent, useRef } from 'react';
import { TouchScrollController } from '../../core/service/rendering.service';

export const GridWidget = (props: {
  children: ReactNode[];
  onClickAction: (event: MouseEvent<HTMLTableElement>) => void;
  scroll: boolean;
}) => {
  const { children, onClickAction, scroll } = props;
  const endRef = useRef<HTMLTableRowElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchScrollRef = useRef(new TouchScrollController());
  if (scroll) endRef.current?.scrollIntoView();

  const onTouchStart = (event: TouchEvent<HTMLTableElement>) => {
    touchScrollRef.current.onTouchStart(event.touches[0].pageY);
    event.preventDefault();
  };
  const onTouchMove = (event: TouchEvent<HTMLTableElement>) => {
    const top = touchScrollRef.current.onTouchMove(event.touches[0].pageY);
    scrollRef.current?.scroll({ top });
    event.preventDefault();
  };

  return (
    <div className="m-0 p-0 w-full h-full overflow-auto" ref={scrollRef}>
      <table
        className="m-0 table-fixed w-full"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onClick={onClickAction}>
        <tbody>
          {children}
          <tr ref={endRef} />
        </tbody>
      </table>
    </div>
  );
};
