import { Line, type Canvas } from "fabric";
import type Tool from "./Tool";
import CanvasUtil from "../utils/CanvasUtil";
import { useBoardStore } from "@/stores/board";

export default class LineTool implements Tool {
    private canvas: Canvas;
    private mouseDownCallback: any;
    private mouseUpCallback: any;
    private mouseMoveCallback: any;
    private line: Line | null = null;
    private isDown = false;
    private store = useBoardStore();
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.mouseDownCallback = this.proccessMouseDown.bind(this);
        this.mouseMoveCallback = this.proccessMouseMove.bind(this);
        this.mouseUpCallback = this.proccessMouseUp.bind(this);
    }
    public active(): void {
        this.canvas.defaultCursor = 'cell';
        this.canvas.on('mouse:down', this.mouseDownCallback);
        this.canvas.on('mouse:move', this.mouseMoveCallback);
        this.canvas.on('mouse:up', this.mouseUpCallback);
    }
    public inactive(): void {
        this.canvas.off('mouse:down', this.mouseDownCallback);
        this.canvas.off('mouse:move', this.mouseMoveCallback);
        this.canvas.off('mouse:up', this.mouseUpCallback);
    }
    private proccessMouseDown(options: any) {
        this.isDown = true;
        var pointer = this.canvas.getScenePoint(options.e);
        this.line = new Line([pointer.x, pointer.y, pointer.x, pointer.y], {
            stroke: this.store.color,
            strokeWidth: 3,
            hasControls: false,
            hasBorders: false,
            lockMovementX: false,
            lockMovementY: false,
            hoverCursor: 'cell',
            selectable: false,
            isTmp: true
        });
        this.canvas.add(this.line);
    }
    private proccessMouseMove(options: any) {
        if (!this.isDown) return;
        if (this.line) {
            var pointer = this.canvas.getScenePoint(options.e);
            this.line.set({
                x2: pointer.x,
                y2: pointer.y
            });
            this.canvas.requestRenderAll();
        }
    }
    private proccessMouseUp(options: any) {
        if (this.line) {
            (this.line as any).isTmp = false;
            this.line.dirty = true;
            this.line.setCoords();
            CanvasUtil.fireObjectAdded(this.canvas, this.line);
            this.isDown = false;
            this.line = null;
        }
    }

}