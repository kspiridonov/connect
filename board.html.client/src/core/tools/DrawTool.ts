import { Canvas, Path, PencilBrush } from "fabric";
import type Tool from "./Tool";
import CanvasUtil from "../utils/CanvasUtil";
export default class DrawTool implements Tool {
    private canvas: Canvas;
    private pathCreatedCallback: any;
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.pathCreatedCallback = this.proccessPathCreated.bind(this);
    }
    active(): void {
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = true;
        this.canvas.freeDrawingBrush = new PencilBrush(this.canvas);
        this.canvas.freeDrawingBrush.width = 3;
        this.canvas.freeDrawingBrush.color = '#233f80'
        this.canvas.on('path:created', this.pathCreatedCallback);
    }
    inactive(): void {
        this.canvas.isDrawingMode = false;
        this.canvas.off('path:created', this.pathCreatedCallback);
    }
    private proccessPathCreated(options: any) {
        let obj = options.path;
        if (options.path instanceof Path) {
            options.path.selectable = false;
            options.path.evented = false;
        }
        CanvasUtil.fireObjectAdded(this.canvas, options.path);
        console.debug("Path created");
    }

}