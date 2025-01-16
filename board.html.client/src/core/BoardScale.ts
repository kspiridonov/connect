import { Canvas, Point } from "fabric";

export default class BoardScale {
    private canvas: Canvas;
    private boardWidth: number;
    private boardHeight: number;
    private screenWidth: number;
    private screenHeight: number;
    private SCALE_POINT: Point;
    private USE_MOUSE: boolean;
    private RESIZE_CANVAS: boolean;
    private minZoomFactor: number;
    constructor(canvas: Canvas, minZoomFactor: number, boardWidth: number, boardHeight: number, screenWidth: number, screenHeight: number, USE_MOUSE: boolean | null | undefined, RESIZE_CANVAS: boolean | null | undefined) {
        this.boardWidth = boardWidth;
        this.boardHeight = boardHeight;
        this.screenWidth = screenWidth;
        this.screenHeight = screenHeight;
        this.canvas = canvas;
        this.minZoomFactor = minZoomFactor;
        var _self = this;

        ////////////////////////////////////////////////////
        this.USE_MOUSE = (USE_MOUSE == undefined || USE_MOUSE == null || USE_MOUSE) ? true : false;
        this.SCALE_POINT = new Point(0, 0);
        if (USE_MOUSE) {
            var mousewheelevt = (/Firefox/i.test(navigator.userAgent)) ? "DOMMouseScroll" : "mousewheel";
            document.addEventListener(mousewheelevt, function (e: any) {
                var detail = e.detail ? e.detail : e.wheelDelta;
                if (detail > 0) {
                    _self.zoomIn();
                }
                else {
                    _self.zoomOut();
                }
            }, false);
        }
        this.RESIZE_CANVAS = RESIZE_CANVAS ? true : false;
    }

    public zoomIn() {
        this.canvas.zoomToPoint(this.SCALE_POINT, this.canvas.getZoom() * 1.1);
        if (this.RESIZE_CANVAS) {
            this.canvas.setWidth(this.canvas.getWidth() * 1.1)
            this.canvas.setHeight(this.canvas.getHeight() * 1.1);
            this.canvas.calcOffset();
            this.canvas.fire<any>("canvas:resize", {
                target: {
                    width: Math.ceil(this.canvas.getWidth()),
                    height: Math.ceil(this.canvas.getHeight())
                }
            });
            this.canvas.requestRenderAll();
        }
    };
    public zoomOut() {
        var boundaries = this.canvas.calcViewportBoundaries();
        if (boundaries.br.x >= this.boardWidth || boundaries.br.y >= this.boardHeight) {
            this.canvas.absolutePan(new Point(0, 0));
        }
        var zoomFactor = this.canvas.getZoom() / 1.1;
        console.trace("Zoom factor: " + zoomFactor);
        if (zoomFactor < this.minZoomFactor) {
            this.canvas.zoomToPoint(this.SCALE_POINT, this.minZoomFactor);
            if (this.RESIZE_CANVAS) {
                this.canvas.setWidth(this.screenWidth);
                this.canvas.setHeight(this.screenHeight);
            }
        } else {
            this.canvas.zoomToPoint(this.SCALE_POINT, zoomFactor);
            if (this.RESIZE_CANVAS) {
                this.canvas.setWidth(this.canvas.getWidth() / 1.1);
                this.canvas.setHeight(this.canvas.getHeight() / 1.1);
            }
        }
        if (this.RESIZE_CANVAS) {
            this.canvas.calcOffset();
            this.canvas.fire<any>("canvas:resize", {
                target: {
                    width: Math.ceil(this.canvas.getWidth()),
                    height: Math.ceil(this.canvas.getHeight())
                }
            });
        }
        this.canvas.requestRenderAll();
    }

}