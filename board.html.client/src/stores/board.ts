import Board, { ActiveBoardTool } from '@/core/Board'
import { defineStore } from 'pinia'
export const useBoardStore = defineStore('board', {
    state: () => {
        return {
            activeBoardTool: ActiveBoardTool.Move,
            canUndo: false,
            canRedo: false
        }
    },
    actions: {
        setMoveAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Move;
            Board.getInstance().setMoveAsActiveTool();
        },
        setDrawAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Draw;
            Board.getInstance().setDrawAsActiveTool();
        },
        setDeleteAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Delete;
            Board.getInstance().setDeleteAsActiveTool();
        },
        setLineAsActiveTool() {
            this.activeBoardTool = ActiveBoardTool.Line;
            Board.getInstance().setLineAsActiveTool();
        },
        undo() {
            Board.getInstance().undo();
        },
        redo() {
            Board.getInstance().redo();
        },
        updateUndoRedoActivity() {
            this.canUndo = Board.getInstance().canUndo();
            this.canRedo = Board.getInstance().canRedo();
        }
    }
})