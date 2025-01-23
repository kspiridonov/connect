import { Point, Canvas, type TCornerPoint } from "fabric";
import type Tool from "./Tool";

export default class BoardMoveTool implements Tool {
    private canvas: Canvas;
    private boardWidth: number;
    private boardHeight: number;
    private enabled: boolean = false;
    private startX: number | null = null;
    private startY: number | null = null;
    private mouseMoveCallback: any;
    private mouseDownCallback: any;
    private mouseUpCallback: any;
    constructor(canvas: Canvas, boardWidth: number, boardHeight: number) {
        this.canvas = canvas;
        this.boardWidth = boardWidth;
        this.boardHeight = boardHeight;
        this.mouseDownCallback = this.proccessMouseDown.bind(this);
        this.mouseUpCallback = this.proccessMouseUp.bind(this);
    }
    active(): void {
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'pointer';
        this.canvas.isDrawingMode = false;
        this.canvas.on('mouse:down', this.mouseDownCallback);
        this.canvas.on('mouse:up', this.mouseUpCallback);

    }
    inactive(): void {
        this.canvas.off('mouse:down', this.mouseDownCallback);
        this.canvas.off('mouse:up', this.mouseUpCallback);
    }
    setEnabled(startX: number, startY: number) {
        this.enabled = true;
        this.startX = startX;
        this.startY = startY;
        this.mouseMoveCallback = this.processMove.bind(this);
        this.canvas.on('mouse:move', this.mouseMoveCallback);
    };
    setDisabled() {
        this.enabled = false;
        this.startX = null;
        this.startY = null;
        this.canvas.off('mouse:move', this.mouseMoveCallback);
    };

    private processMove(options: any) {
        var mousePointInScene = this.canvas.getPointer(options.e);
        var deltaX = mousePointInScene.x - (this.startX != null ? this.startX : 0);
        var deltaY = mousePointInScene.y - (this.startY != null ? this.startY : 0);
        this.moveBoard(deltaX, deltaY);
    }
    public moveBoard(deltaX: number, deltaY: number) {
        var currentZoom = this.canvas.getZoom();
        var fixedDeltaX = deltaX;
        var fixedDeltaY = deltaY;
        var boundaries = this.canvas.calcViewportBoundaries();
        var fix = this.fixTopLeft(boundaries, deltaX, deltaY, fixedDeltaX, fixedDeltaY);
        fixedDeltaX = fix.fixedDeltaX;
        fixedDeltaY = fix.fixedDeltaY;
        fix = this.fixBottomRight(boundaries, deltaX, deltaY, fixedDeltaX, fixedDeltaY);
        fixedDeltaX = fix.fixedDeltaX;
        fixedDeltaY = fix.fixedDeltaY;
        var delta = new Point(fixedDeltaX * currentZoom, fixedDeltaY * currentZoom);
        this.canvas.relativePan(delta);
        let savedObjects = this.canvas.getObjects();
        savedObjects.forEach((o) => {
            if(o.isOnScreen()){
                o.visible = true;
            }else{
                o.visible = false;
            }
        });
        if (delta.x || delta.y) this.canvas.fire<any>("scene:moved", {});
    }

    private fixTopLeft(boundaries: TCornerPoint, deltaX: number, deltaY: number, fixedDeltaX: number, fixedDeltaY: number) {
        var newTlX = boundaries.tl.x - deltaX;
        var newTlY = boundaries.tl.y - deltaY;
        if (newTlX < 0 || newTlY < 0) {
            if (newTlX < 0 && newTlY < 0) {
                fixedDeltaX = boundaries.tl.x;
                fixedDeltaY = boundaries.tl.y;
            } else if (newTlX < 0) {
                fixedDeltaX = boundaries.tl.x;
            } else {
                fixedDeltaY = boundaries.tl.y;
            }
        }

        return { fixedDeltaX: fixedDeltaX, fixedDeltaY: fixedDeltaY }
    }

    private fixBottomRight(boundaries: TCornerPoint, deltaX: number, deltaY: number, fixedDeltaX: number, fixedDeltaY: number) {
        if (boundaries.br.x - deltaX > this.boardWidth || boundaries.br.y - deltaY > this.boardHeight) {
            if (boundaries.br.x - deltaX > this.boardWidth && boundaries.br.y - deltaY > this.boardHeight) {
                fixedDeltaX = boundaries.br.x - this.boardWidth;
                fixedDeltaY = boundaries.br.y - this.boardHeight;
            } else if (boundaries.br.x - deltaX > this.boardWidth) {
                fixedDeltaX = boundaries.br.x - this.boardWidth;
            } else if (boundaries.br.y - deltaY > this.boardHeight) {
                fixedDeltaY = boundaries.br.y - this.boardHeight;
            }

            var newTlX = boundaries.tl.x - fixedDeltaX;
            var newTlY = boundaries.tl.y - fixedDeltaY;
            if (newTlX < 0) {
                fixedDeltaX = 0;
            }
            if (newTlY < 0) {
                fixedDeltaY = 0;
            }

        }

        return { fixedDeltaX: fixedDeltaX, fixedDeltaY: fixedDeltaY }
    }

    private proccessMouseDown(options: any) {
        var startPointInScene = this.canvas.getPointer(options.e);
        this.setEnabled(startPointInScene.x, startPointInScene.y);
        this.canvas.fire<any>("board:move:enabled", options);
    }
    private proccessMouseUp(options: any) {
        this.setDisabled();
        this.canvas.fire<any>("board:move:disabled", options);
    }
}