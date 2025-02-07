import type { Canvas } from "fabric";
import type Tool from "./Tool";
import Grid from "../Grid";
import CanvasUtil from "../utils/CanvasUtil";

export default class DeleteTool implements Tool {
    private canvas: Canvas;
    private mouseDownCallback: any;
    private mouseUpCallback: any;
    private mouseOverCallback: any;
    private mouseOutCallback: any;
    private selectionCreatedCallback: any;
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.mouseDownCallback = this.proccessMouseDown.bind(this);
        this.mouseUpCallback = this.proccessMouseUp.bind(this);
        this.mouseOverCallback = this.proccessMouseOver.bind(this);
        this.mouseOutCallback = this.proccessMouseOut.bind(this);
        this.selectionCreatedCallback = this.proccessSelectionCreated.bind(this);
    }
    active(): void {
        this.canvas.skipTargetFind = false;
        this.canvas.selection = true;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = false;
        let objects = this.canvas.getObjects();
        for (let i = 0; i < objects.length; i++) {
            if ((objects[i] as any).id != Grid.id) {
                objects[i].evented = true;
                objects[i].selectable = true;
                objects[i].hasBorders = true;
                objects[i].borderColor = 'red';
                objects[i].hoverCursor = 'pointer'
                objects[i].hasControls = false;
            }
        }
        this.canvas.on('mouse:down', this.mouseDownCallback);
        this.canvas.on('mouse:up', this.mouseUpCallback);
        this.canvas.on('mouse:over', this.mouseOverCallback);
        this.canvas.on('mouse:out', this.mouseOutCallback);
        this.canvas.on('selection:created', this.selectionCreatedCallback);
    }
    inactive(): void {
        this.canvas.skipTargetFind = true;
        this.canvas.off('mouse:down', this.mouseDownCallback);
        this.canvas.off('mouse:up', this.mouseUpCallback);
        this.canvas.off('mouse:over', this.mouseOverCallback);
        this.canvas.off('mouse:out', this.mouseOutCallback);
        this.canvas.off('selection:created', this.selectionCreatedCallback);
    }

    private proccessMouseDown(options: any) {
        this.canvas.off('mouse:over', this.mouseOverCallback);
        this.canvas.off('mouse:out', this.mouseOutCallback);
        this.canvas.discardActiveObject();
        this.canvas.renderAll();
        if (options.target != null) {
            this.canvas.remove(options.target);
            CanvasUtil.fireObjectRemoved(this.canvas, options.target.toObject());
        }
    }
    private proccessMouseUp(options: any) {
        this.canvas.on('mouse:over', this.mouseOverCallback);
        this.canvas.on('mouse:out', this.mouseOutCallback);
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
                options.target.hoverCursor = 'default'
                this.canvas.discardActiveObject();
                this.canvas.renderAll();
            }
        }
    }

    private proccessSelectionCreated() {
        let activeObjects = this.canvas.getActiveObjects();
        if (activeObjects.length == 1) return;
        this.canvas.discardActiveObject();
        this.canvas.renderAll();
        let objectsForDelete: any[] = [];
        activeObjects.forEach((activeObject) => {
            activeObject.hasControls = false;
            if (activeObject.group) {
                activeObject.group.hasControls = false;
                activeObject.group.borderColor = "red";
            }
            console.trace("Active objects for delete: " + JSON.stringify(activeObject));
            objectsForDelete.push(activeObject.toObject());
            this.canvas.remove(activeObject);
        });
        CanvasUtil.fireObjectRemoved(this.canvas, objectsForDelete);
    }

}