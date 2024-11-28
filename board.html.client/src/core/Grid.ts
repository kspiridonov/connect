import { Canvas, Line } from "fabric";

export default class Grid {
    private static GRID_SIZE: number = 30;
    public static id = "GRID";
    private static borders: Line[] = [];
    static createGrid(width: number, height: number, canvas: Canvas) {
        let GRID_SIZE = Grid.GRID_SIZE;
        let id = Grid.id;
        var widthInGrid = Math.ceil(width / GRID_SIZE);
        var heightInGrid = Math.ceil(height / GRID_SIZE);
        for (var i = 0; i < widthInGrid + 1; i++) {
            if (i % 5 == 0) continue;
            var line = new Line([0 + i * GRID_SIZE, 0, 0 + i * GRID_SIZE, heightInGrid * GRID_SIZE], {
                id: id,
                stroke: '#ddd',
                selectable: false,
                evented: false
            });
            canvas.insertAt(0, line);
        }
        for (var i = 0; i < heightInGrid + 1; i++) {
            if (i % 5 == 0) continue;
            var line = new Line([0, 0 + i * GRID_SIZE, widthInGrid * GRID_SIZE, 0 + i * GRID_SIZE], {
                id: id,
                stroke: '#ddd',
                selectable: false,
                evented: false
            });
            canvas.insertAt(0, line);
        }
        for (var i = 0; i < widthInGrid + 1; i++) {
            if (i % 5 != 0) continue;
            if (i != 0 && i != widthInGrid) {
                var line = new Line([0 + i * GRID_SIZE, 0, 0 + i * GRID_SIZE, heightInGrid * GRID_SIZE], {
                    id: id,
                    stroke: '#cccccc',
                    selectable: false,
                    evented: false
                });
                canvas.add(line);
            }
        }
        for (var i = 0; i < heightInGrid + 1; i++) {
            if (i % 5 != 0) continue;
            if (i != 0 && i != heightInGrid) {
                var line = new Line([0, 0 + i * GRID_SIZE, widthInGrid * GRID_SIZE, 0 + i * GRID_SIZE], {
                    id: id,
                    stroke: '#cccccc',
                    selectable: false,
                    evented: false
                });
                canvas.add(line);
            }
        }

        line = new Line([0, 0, 0, height], {
            id: id,
            stroke: 'black',
            strokeWidth: 2,
            selectable: false,
            isBorder: true,
            evented: false
        });
        canvas.add(line);
        this.borders.push(line);
        line = new Line([0, 0, width, 0], {
            id: id,
            stroke: 'black',
            strokeWidth: 2,
            selectable: false,
            isBorder: true,
            evented: false
        });
        canvas.add(line);
        this.borders.push(line);
        line = new Line([width - 2, 0, width - 2, height], {
            id: id,
            stroke: 'black',
            strokeWidth: 2,
            selectable: false,
            isBorder: true,
            evented: false
        });
        canvas.add(line);
        this.borders.push(line);
        line = new Line([0, height - 2, width - 2, height - 2], {
            id: id,
            stroke: 'black',
            strokeWidth: 2,
            selectable: false,
            isBorder: true,
            evented: false
        });
        canvas.add(line);
        this.borders.push(line);
    }

    static setRightGridIndex(canvas: Canvas) {
        this.borders.forEach(function (border) {
            // border.moveTo(0);
        });
        canvas.forEachObject(function (obj) {
            /* if (obj.id == id && !obj.isBorder) {
                 obj.moveTo(0);
             }*/
        });
    }
}