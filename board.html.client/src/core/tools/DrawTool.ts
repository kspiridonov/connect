import { Canvas, Path, PencilBrush } from "fabric";
import type Tool from "./Tool";
import CanvasUtil from "../utils/CanvasUtil";
import { useBoardStore } from "@/stores/board";
export default class DrawTool implements Tool {
    private canvas: Canvas;
    private pathCreatedCallback: any;
    private mouseDownCallback: any;
    private store = useBoardStore();
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.pathCreatedCallback = this.proccessPathCreated.bind(this);
        this.mouseDownCallback = this.proccessMouseDown.bind(this);
    }
    active(): void {
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = true;
        this.canvas.freeDrawingBrush = new PencilBrush(this.canvas);
        this.canvas.freeDrawingBrush.width = 3;
        this.canvas.freeDrawingBrush.color = this.store.color;
        this.canvas.on('path:created', this.pathCreatedCallback);
        this.canvas.on('mouse:down:before', this.mouseDownCallback);
    }
    inactive(): void {
        this.canvas.isDrawingMode = false;
        this.canvas.off('path:created', this.pathCreatedCallback);
        this.canvas.off('mouse:down:before', this.mouseDownCallback);
    }
    private proccessPathCreated(options: any) {
        let obj = options.path;
        if (options.path instanceof Path) {
            options.path.selectable = false;
            options.path.evented = false;
            options.path.hasBorders = false;
            options.path.hasControls = false;
        }
        CanvasUtil.fireObjectAdded(this.canvas, options.path);
    }

    private proccessMouseDown(options: any) {
        if (this.canvas.freeDrawingBrush) {
            this.canvas.freeDrawingBrush.color = this.store.color;
        }
    }

}