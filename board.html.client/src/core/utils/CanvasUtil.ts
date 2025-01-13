import { useBoardStore } from "@/stores/board";
import type { Canvas } from "fabric";
import { v4 as uuidv4 } from 'uuid';
export default class CanvasUtil {
    static fireObjectAdded(canvas: Canvas, object: any, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        if (!object.id) {
            object.id = uuidv4();
        } else {
            console.warn("fireObjectAdded: object already has id: " + object.id + ". Skip fire");
            return;
        }
        canvas.fire<any>("board:object:added", { target: object, isLocal: isLocal });

    }
    static fireObjectRemoved(canvas: Canvas, object: any, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        canvas.fire<any>("board:object:removed", { target: object, isLocal: isLocal });
    }
    static fireObjectModified(canvas: Canvas, objectBeforeModified: any, objectAfterModified: any, isLocal: boolean = true) {
        const store = useBoardStore();
        store.setCanUndo()
        canvas.fire<any>("board:object:modified", { target: { before: objectBeforeModified, after: objectAfterModified }, isLocal: isLocal });
    }
}