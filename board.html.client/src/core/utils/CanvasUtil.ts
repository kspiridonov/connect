import { useBoardStore } from "@/stores/board";
import type { Canvas } from "fabric";
import { v4 as uuidv4 } from 'uuid';
export default class CanvasUtil {
    static renderTimeoutId: any = 0;
    static lastRenderTs = 0;
    static fireObjectAdded(canvas: Canvas, object: any, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        if (!object.id) {
            object.id = uuidv4();
        } else {
            console.warn("fireObjectsAdded: object already has id: " + object.id + ". Skip fire");
            return;
        }
        canvas.fire<any>("board:objects:added", { objectsAfter: [object.toObject()], isLocal: isLocal });

    }
    static fireObjectRemoved(canvas: Canvas, objects: any, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        let _objects = objects;
        if (!Array.isArray(_objects)) _objects = [_objects];
        canvas.fire<any>("board:objects:removed", { objectsBefore: _objects, isLocal: isLocal });
    }
    static fireObjectModified(canvas: Canvas, objectsBeforeModified: any[] | null, objectsAfterModified: any[] | null, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        canvas.fire<any>("board:objects:modified", { objectsBefore: objectsBeforeModified, objectsAfter: objectsAfterModified, isLocal: isLocal });
    }
    static requestRenderAll(canvas: Canvas) {
        clearTimeout(this.renderTimeoutId);
        if (Date.now() - this.lastRenderTs > 500) {
            this.lastRenderTs = Date.now();
            canvas.requestRenderAll();
        } else {
            this.renderTimeoutId = setTimeout(() => {
                this.lastRenderTs = Date.now();
                canvas.requestRenderAll();
            }, 500)
        }
    }
}