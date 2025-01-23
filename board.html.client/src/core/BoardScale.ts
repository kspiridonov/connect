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
        this.canvas.setZoom(screenWidth/1600);
        if (USE_MOUSE) {
            var mousewheelevt = (/Firefox/i.test(navigator.userAgent)) ? "DOMMouseScroll" : "mousewheel";
            document.addEventListener(mousewheelevt, function (e: any) {
                var detail = e.detail ? e.detail : e.wheelDelta;
                if (detail > 0) {
                    _self.zoomIn({ x: e.x, y: e.y });
                }
                else {
                    _self.zoomOut({ x: e.x, y: e.y });
                }
                let savedObjects = _self.canvas.getObjects();
                savedObjects.forEach((o) => {
                    if(o.isOnScreen()){
                        o.visible = true;
                    }else{
                        o.visible = false;
                    }
                });
            }, false);
        }
        this.RESIZE_CANVAS = RESIZE_CANVAS ? true : false;
    }

    public zoomIn(mousePoint: any) {
        this.SCALE_POINT = new Point(mousePoint.x, mousePoint.y);
        this.canvas.zoomToPoint(this.SCALE_POINT, this.canvas.getZoom() * 1.1);
        var boundaries = this.canvas.calcViewportBoundaries();
        let viewoprtTransform = this.canvas.viewportTransform;
        console.log("boundaries: " + JSON.stringify(boundaries));
        let x = -1 * viewoprtTransform[4];
        let y = -1 * viewoprtTransform[5];
        let needPan = false;
        if (boundaries.tl.x < 0 && boundaries.tl.y < 0) {
            needPan = true;
            x = 0;
            y = 0;
        } else if (boundaries.tl.x < 0) {
            needPan = true;
            x = 0;
        } else if (boundaries.tl.y < 0) {
            needPan = true;
            y = 0;
        }
        if (boundaries.br.x >= this.boardWidth && boundaries.br.y >= this.boardHeight) {
            needPan = true;
            x = 0;
            y = 0;
        } else if (boundaries.br.x >= this.boardWidth) {
            needPan = true;
            x = 0;
        } else if (boundaries.br.y >= this.boardHeight) {
            needPan = true;
            y = 0;
        }
        if(needPan){
            this.canvas.absolutePan(new Point(x, y));
        }
        this.canvas.requestRenderAll();
    };
    public zoomOut(mousePoint: any) {
        this.SCALE_POINT = new Point(mousePoint.x, mousePoint.y);
        var zoomFactor = this.canvas.getZoom() / 1.1;
        console.trace("Zoom factor: " + zoomFactor);
        if (zoomFactor < this.minZoomFactor) {
            this.canvas.zoomToPoint(this.SCALE_POINT, this.minZoomFactor);
        } else {
            this.canvas.zoomToPoint(this.SCALE_POINT, zoomFactor);
        }
        var boundaries = this.canvas.calcViewportBoundaries();
        let viewoprtTransform = this.canvas.viewportTransform;
        console.log("boundaries: " + JSON.stringify(boundaries));
        let x = -1 * viewoprtTransform[4];
        let y = -1 * viewoprtTransform[5];
        let needPan = false;
        if (boundaries.tl.x < 0 && boundaries.tl.y < 0) {
            needPan = true;
            x = 0;
            y = 0;
        } else if (boundaries.tl.x < 0) {
            needPan = true;
            x = 0;
        } else if (boundaries.tl.y < 0) {
            needPan = true;
            y = 0;
        }
        if (boundaries.br.x >= this.boardWidth && boundaries.br.y >= this.boardHeight) {
            needPan = true;
            x = 0;
            y = 0;
        } else if (boundaries.br.x >= this.boardWidth) {
            needPan = true;
            x = 0;
        } else if (boundaries.br.y >= this.boardHeight) {
            needPan = true;
            y = 0;
        }
        if(needPan){
            this.canvas.absolutePan(new Point(x, y));
        }
        this.canvas.requestRenderAll();
    }

}