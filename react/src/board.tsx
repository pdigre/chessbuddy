import React from 'react';
import {
  Chessboard,
  ChessboardOptions,
  PieceDropHandlerArgs,
  PieceHandlerArgs,
  SquareHandlerArgs,
} from 'react-chessboard';
import { BoardMarker, ConfigService } from '../../core/service/config.service';
import { observer } from 'mobx-react';
import { RenderingService } from '../../core/service/rendering.service';
import { EditService } from '../../core/service/edit.service';
import { Square } from 'chess.js';

function markerStyle(marker: BoardMarker): React.CSSProperties {
  switch (marker.kind) {
    case 'edit':
    case 'fact':
      return {
        background: `radial-gradient(circle, ${marker.color} 36%, transparent 40%)`,
        borderRadius: '50%',
      };
    case 'hint-secondary':
      return {
        background: 'radial-gradient(circle, #00ff4c 36%, transparent 30%)',
        borderRadius: '10%',
      };
    case 'hint-primary':
      return {
        background: 'radial-gradient(circle, #00ff4c 36%, transparent 50%)',
        borderRadius: '10%',
      };
    case 'castling':
      return {
        background: `radial-gradient(circle, ${marker.color} 36%, transparent 80%)`,
        borderRadius: '10%',
      };
  }
}

export const Board = observer(
  ({ config }: { edit: EditService; rendering: RenderingService; config: ConfigService }) => {
    const {
      position,
      orientation,
      boardWidth,
      lightSquareColor,
      darkSquareColor,
      markers,
      onPieceDrop,
      onPieceDragStart,
      onSquareClick,
    } = config.getBoardLogic();

    const squareStyles: Record<string, React.CSSProperties> = {};
    for (const marker of markers) {
      squareStyles[marker.square] = markerStyle(marker);
    }

    const chessboardOptions: ChessboardOptions = {
      position,
      boardOrientation: orientation,
      boardStyle: { width: boardWidth, height: boardWidth },
      onPieceDrop: ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) =>
        onPieceDrop(sourceSquare as Square, targetSquare as Square),
      onPieceDrag: ({ square }: PieceHandlerArgs) => onPieceDragStart(square as Square),
      onSquareClick: ({ square }: SquareHandlerArgs) => onSquareClick(square as Square),
      squareStyles,
      lightSquareStyle: { backgroundColor: lightSquareColor },
      darkSquareStyle: { backgroundColor: darkSquareColor },
    } satisfies ChessboardOptions;
    return <Chessboard options={chessboardOptions} />;
  }
);
