import { util, type Canvas } from "fabric";
import type Tool from "./Tool";
import Grid from "../Grid";
import CanvasUtil from "../utils/CanvasUtil";

export default class MoveObjectTool implements Tool {
    private canvas: Canvas;
    private objectsBeforeModified: any[] | null = null;
    private selectionCreatedCallback: any;
    private selectionClearedCallback: any;
    private objectModifiedCallback: any;
    constructor(canvas: Canvas) {
        this.canvas = canvas;
        this.selectionCreatedCallback = this.proccessSelectionCreated.bind(this);
        this.selectionClearedCallback = this.proccessSelectionCleared.bind(this);
        this.objectModifiedCallback = this.proccessObjectModified.bind(this);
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
            }
        }
        this.canvas.on('selection:created', this.selectionCreatedCallback);
        this.canvas.on('selection:cleared', this.selectionClearedCallback);
    }
    inactive(): void {
        this.canvas.skipTargetFind = true;
        this.canvas.discardActiveObject();
        this.canvas.renderAll();
        this.canvas.off('selection:created', this.selectionCreatedCallback);
        this.canvas.off('selection:cleared', this.selectionClearedCallback);
        let objects = this.canvas.getObjects();
        for (let i = 0; i < objects.length; i++) {
            if ((objects[i] as any).id != Grid.id) {
                objects[i].evented = false;
                objects[i].selectable = false;
            }
        }
        this.canvas.selection = false;
    }
    private proccessSelectionCreated() {
        console.log("selection created");
        this.objectsBeforeModified = this.canvas.getActiveObjects().map((obj) => {
            obj.hasControls = false;
            let absoluteLeft = obj.left;
            let absoluteTop = obj.top;
            if (obj.group) {
                // see https://stackoverflow.com/questions/29829475/how-to-get-the-canvas-relative-position-of-an-object-that-is-in-a-group
                absoluteLeft = obj.left + obj.group.left + obj.group.width / 2
                absoluteTop = obj.top + obj.group.top + obj.group.height / 2
                obj.group.hasControls = false;
                obj.group.borderColor = "";
            }
            obj.hasBorders = false;
            obj.hoverCursor = 'pointer'

            let myobj = obj.toObject();
            myobj.left = absoluteLeft
            myobj.top = absoluteTop
            return myobj;
        });
        this.canvas.on('object:modified', this.objectModifiedCallback);
    }
    private proccessSelectionCleared() {
        console.log("selection cleared");
        this.objectsBeforeModified = null;
        this.canvas.off('object:modified', this.objectModifiedCallback);
    }
    private proccessObjectModified() {
        var objectsAfterModified = this.canvas.getActiveObjects().map((obj) => {
            obj.hasControls = false;
            let absoluteLeft = obj.left;
            let absoluteTop = obj.top;
            if (obj.group) {
                // see https://stackoverflow.com/questions/29829475/how-to-get-the-canvas-relative-position-of-an-object-that-is-in-a-group
                absoluteLeft = obj.left + obj.group.left + obj.group.width / 2
                absoluteTop = obj.top + obj.group.top + obj.group.height / 2
                obj.group.hasControls = false;
                obj.group.borderColor = "";
            }
            obj.hasBorders = false;
            obj.hoverCursor = 'pointer'

            let myobj = obj.toObject();
            myobj.left = absoluteLeft
            myobj.top = absoluteTop
            return myobj;
        });
        CanvasUtil.fireObjectModified(this.canvas, this.objectsBeforeModified, objectsAfterModified);
        this.objectsBeforeModified = objectsAfterModified;
    }
}