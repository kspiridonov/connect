import { Canvas, Circle, Point } from "fabric";
import Grid from "./Grid";
import CanvasUtil from "./utils/CanvasUtil";

export default class BoardPointers {
    private canvas: Canvas;
    private RADIUS = 5;
    private pointersById: Map<string, Circle> = new Map<string, Circle>();
    constructor(canvas: Canvas) {
        this.canvas = canvas;
    }

    public mouseMove(options: any) {
        let pointer = this.pointersById.get(options.id);
        if (pointer) {
            pointer.set({ left: options.x - this.RADIUS, top: options.y - this.RADIUS });
            pointer.setCoords();
            CanvasUtil.requestRenderAll(this.canvas);
        } else if (options.id) {
            console.debug("Create new pointer with id: " + options.id);
            var newPointer = new Circle({
                id: Grid.id,
                top: options.y - this.RADIUS,
                left: options.x - this.RADIUS,
                radius: this.RADIUS,
                fill: this.getRandomColor(),
                opacity: 0.4
            });
            newPointer.selectable = false;
            newPointer.evented = false;
            this.canvas.add(newPointer);
            this.pointersById.set(options.id, newPointer);
            CanvasUtil.requestRenderAll(this.canvas);
        }
    }
    public deleteMousePointer(options: any) {
        let pointer = this.pointersById.get(options);
        if (pointer) {
            this.canvas.remove(pointer);
            this.canvas.renderAll();
            this.pointersById.delete(options);
        }
    }
    private getRandomColor() {
        var letters = '0123456789ABCDEF';
        var color = '#';
        for (var i = 0; i < 6; i++) {
            color += letters[Math.floor(Math.random() * 16)];
        }
        return color;
    }
}