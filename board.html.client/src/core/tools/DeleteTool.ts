import type { Canvas } from "fabric";
import type Tool from "./Tool";
import Grid from "../Grid";
import CanvasUtil from "../utils/CanvasUtil";

export default class DeleteTool implements Tool {
    private canvas: Canvas;
    private mouseDownCallback: any;
    private mouseOverCallback: any;
    private mouseOutCallback: any;
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.mouseDownCallback = this.proccessMouseDown.bind(this);
        this.mouseOverCallback = this.proccessMouseOver.bind(this);
        this.mouseOutCallback = this.proccessMouseOut.bind(this);
    }
    active(): void {
        this.canvas.selection = false;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = false;
        let objects = this.canvas.getObjects();
        for (let i = 0; i < objects.length; i++) {
            if ((objects[i] as any).id != Grid.id) {
                objects[i].evented = true;
            }
        }
        this.canvas.on('mouse:down', this.mouseDownCallback);
        this.canvas.on('mouse:over', this.mouseOverCallback);
        this.canvas.on('mouse:out', this.mouseOutCallback);
    }
    inactive(): void {
        this.canvas.off('mouse:down', this.mouseDownCallback);
        this.canvas.off('mouse:over', this.mouseOverCallback);
        this.canvas.off('mouse:out', this.mouseOutCallback);
    }

    private proccessMouseDown(options: any) {
        if (options.target != null) {
            this.canvas.remove(options.target);
            CanvasUtil.fireObjectRemoved(this.canvas, options.target.toObject());
        }
    }
    private proccessMouseOver(options: any) {
        if (options.target) {
            if (options.target) {
                console.trace("Object id over (for delete): " + options.target.id);
                options.target.hasControls = false;
                options.target.hasBorders = true;
                options.target.selectable = true;
                options.target.borderColor = 'red';
                options.target.hoverCursor = 'pointer'
                this.canvas.setActiveObject(options.target);
                this.canvas.renderAll();
            }
        }
    }
    private proccessMouseOut(options: any) {
        if (options.target) {
            if (options.target) {
                options.target.hasControls = false;
                options.target.selectable = false;
                options.target.hoverCursor = 'default'
                this.canvas.discardActiveObject();
                this.canvas.renderAll();
            }
        }
    }

}