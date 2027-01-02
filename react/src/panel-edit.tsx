import React, { ReactNode } from 'react';
import {
  FaChessBishop,
  FaChessKing,
  FaChessKnight,
  FaChessPawn,
  FaChessQueen,
  FaChessRook,
} from 'react-icons/fa';
import { MdCheck, MdDelete } from 'react-icons/md';
import { observer } from 'mobx-react';
import { EDIT_FLAGS, EditService } from '../../core/service/edit.service';
import { ConfigBoolean, ConfigButton } from './config-widgets';

const PieceCell = ({
  edit,
  piece,
  children,
}: {
  edit: EditService;
  piece: string;
  children: ReactNode;
}) => <td onClick={() => edit.editPiece(piece)}>{children}</td>;

export const PanelEdit = observer(({ edit }: { edit: EditService }) => {
  return (
    <div>
      <table className="m-0 table-fixed w-full border-spacing-2">
        <tbody>
          <tr>
            <PieceCell edit={edit} piece="k">
              <FaChessKing className="text-7xl text-black" />
            </PieceCell>
            <PieceCell edit={edit} piece="q">
              <FaChessQueen className="text-7xl text-black" />
            </PieceCell>
            <PieceCell edit={edit} piece="r">
              <FaChessRook className="text-7xl text-black" />
            </PieceCell>
          </tr>
          <tr>
            <PieceCell edit={edit} piece="b">
              <FaChessBishop className="text-7xl text-black" />
            </PieceCell>
            <PieceCell edit={edit} piece="n">
              <FaChessKnight className="text-7xl text-black" />
            </PieceCell>
            <PieceCell edit={edit} piece="p">
              <FaChessPawn className="text-7xl text-black" />
            </PieceCell>
          </tr>
          <tr>
            <PieceCell edit={edit} piece=" ">
              <MdDelete className="text-7xl text-red-500" />
            </PieceCell>
            <td colSpan={2}>
              {EDIT_FLAGS.map(flag => (
                <ConfigBoolean key={flag.id} item={edit} id={flag.id} label={flag.label} />
              ))}
            </td>
          </tr>
          <tr>
            <PieceCell edit={edit} piece="K">
              <FaChessKing className="text-7xl text-white" />
            </PieceCell>
            <PieceCell edit={edit} piece="Q">
              <FaChessQueen className="text-7xl text-white" />
            </PieceCell>
            <PieceCell edit={edit} piece="R">
              <FaChessRook className="text-7xl text-white" />
            </PieceCell>
          </tr>
          <tr>
            <PieceCell edit={edit} piece="B">
              <FaChessBishop className="text-7xl text-white" />
            </PieceCell>
            <PieceCell edit={edit} piece="N">
              <FaChessKnight className="text-7xl text-white" />
            </PieceCell>
            <PieceCell edit={edit} piece="P">
              <FaChessPawn className="text-7xl text-white" />
            </PieceCell>
          </tr>
        </tbody>
      </table>

      <ConfigButton onClick={edit.editDoneAction} label="Done" icon={<MdCheck />} />
    </div>
  );
});
