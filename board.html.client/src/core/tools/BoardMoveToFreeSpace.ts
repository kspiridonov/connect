import { Canvas } from "fabric";
import BoardMoveTool from "./BoardMoveTool";
import Grid from "../Grid";

export default class BoardMoveToFreeSpace {
    private canvas: Canvas;
    private boardMoveTool: BoardMoveTool;
    constructor(canvas: Canvas, boardMoveTool: BoardMoveTool) {
        this.canvas = canvas;
        this.boardMoveTool = boardMoveTool;
    }

    public doMove() {
        let objects = this.canvas.getObjects();
        let maxY = -1;
        objects.forEach((object) => {
            if (object.id != Grid.id && maxY < object.getY()) {
                maxY = object.getY();
            }
        });
        var boundaries = this.canvas.calcViewportBoundaries();
        let deltaY =  boundaries.tl.y - maxY;
        this.boardMoveTool.moveBoard(0, deltaY);
    }

}