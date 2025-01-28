import Board, { ActiveBoardTool } from '@/core/Board'
import { defineStore } from 'pinia'
export const useBoardStore = defineStore('board', {
    state: () => {
        return {
            board: null as Board | null,
            color: "#233f80",
            activeBoardTool: ActiveBoardTool.Move,
            canUndo: false,
            canRedo: false
        }
    },
    actions: {
        setMoveAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Move;
            this.board?.setMoveAsActiveTool();
        },
        setDrawAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Draw;
            this.board?.setDrawAsActiveTool();
        },
        setDeleteAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Delete;
            this.board?.setDeleteAsActiveTool();
        },
        setLineAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Line;
            this.board?.setLineAsActiveTool();
        },
        setMoveObjectAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.MoveObject;
            this.board?.setMoveObjectAsActiveTool();
        },
        undo() {
            this.board?.undo();
            this.updateUndoRedoActivity();
        },
        redo() {
            this.board?.redo();
            this.updateUndoRedoActivity();
        },
        updateUndoRedoActivity() {
            this.canUndo = this.board?.canUndo() ?? false;
            this.canRedo = this.board?.canRedo() ?? false;
        },
        setCanUndo() {
            this.canUndo = true;
        },
        doMove() {
            this.board?.doMove();
        }
    }
})