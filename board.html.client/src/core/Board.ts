import { Canvas, util, config } from 'fabric'; // browser
import { useWindowSize } from '@vueuse/core'
import Settings from '@/settings/Settings';
import { } from './CustomFabricProps'
import Grid from './Grid';
import BoardMoveTool from './tools/BoardMoveTool';
import BoardScale from './BoardScale';
import BoardHistory from './history/BoardHistory';
import Keyboard from './Keyboard';
import DrawTool from './tools/DrawTool';
import DeleteTool from './tools/DeleteTool';
import LineTool from './tools/LineTool';
import WebSocketClient from './websocket/WebSocketClient';
import { v4 as uuidv4 } from 'uuid';
import type WebSocketClientListener from './websocket/WebSocketClientListener';
import type { FabricObject } from 'node_modules/fabric/dist/fabric';
import MoveObjectTool from './tools/MoveObjectTool';
import BoardPointers from './BoardPointers';
import { useDisplay } from 'vuetify'
import BoardMoveToFreeSpace from './tools/BoardMoveToFreeSpace';
import CanvasUtil from './utils/CanvasUtil';

type Listener = (options: any) => void;
export enum ActiveBoardTool {
    Move,
    Draw,
    Delete,
    Line,
    MoveObject,
    None
};
export default class Board implements WebSocketClientListener {
    private boardId: string;
    private canvas: Canvas;
    private boardMoveTool: BoardMoveTool;
    private boardMoveToFreeSpaceTool: BoardMoveToFreeSpace
    private drawTool: DrawTool;
    private lineTool: LineTool;
    private moveObjectTool: MoveObjectTool;
    private deleteTool: DeleteTool;
    private boardScale: BoardScale;
    private boardHistory: BoardHistory
    private mouseDownEventTs: number = 0;
    private OBJECT_EDIT_MODE: boolean = false;
    private OBJECT_SELECTION_TIME = 600;
    private activeBoardTool: ActiveBoardTool = ActiveBoardTool.Move;
    private listenersByEventType = new Map<string, Listener[]>();// Map<eventTYpe,[listener]>
    private ws: WebSocketClient;
    private mouseMoveCallback: any;
    private mouseMoveCallbackDebounceTs = 0;
    private boardPointers: BoardPointers;
    constructor(boardId: string) {
        this.boardId = boardId;
        this.mouseMoveCallback = this.proccessMouseMove.bind(this);
        this.canvas = new Canvas(Settings.getCanvasId(), { width: Board.getScreenWidth(), height: Board.getScreenHeight() });
        this.canvas.skipTargetFind = true;
        Grid.createGrid(Settings.getBoardWidth(), Settings.getBoardHeight(), this.canvas);
        this.boardMoveTool = new BoardMoveTool(this.canvas, Settings.getBoardWidth(), Settings.getBoardHeight());
        this.boardMoveToFreeSpaceTool = new BoardMoveToFreeSpace(this.canvas, this.boardMoveTool);
        this.drawTool = new DrawTool(this.canvas);
        this.lineTool = new LineTool(this.canvas);
        this.moveObjectTool = new MoveObjectTool(this.canvas);
        this.deleteTool = new DeleteTool(this.canvas);
        this.boardScale = new BoardScale(this.canvas, this.calcMinZoomFactor(Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight()), Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight(), true, false);
        this.setMoveAsActiveTool();
        this.boardPointers = new BoardPointers(this.canvas);
        //this.ws = new WebSocketClient(`wss://192.168.3.133:8081/ws/board/${boardId}`);
        this.ws = new WebSocketClient(`wss://${window.location.host}/ws/board/${boardId}`);
        this.boardHistory = new BoardHistory(this.canvas, this.ws);
        Keyboard.init(this.canvas, this.boardHistory, this.boardMoveTool);
        this.ws.addListener(this);
    }
    wsOpened(): void {
        this.ws.sendMessage(JSON.stringify({ 'event': 'getObjects' }));
        this.canvas.on("mouse:move", this.mouseMoveCallback);
    }
    wsReOpened(): void {
        this.canvas.off("mouse:move", this.mouseMoveCallback);
        this.canvas.on("mouse:move", this.mouseMoveCallback);
    }
    wsClosed(): void {
        //TODO throw new Error('Method not implemented.');
        this.canvas.off("mouse:move", this.mouseMoveCallback);
    }
    wsMessage(message: any): void {
        let msg = JSON.parse(message)
        if (!msg) {
            return console.error(`Failed to parse message: ${message}`)
        }
        switch (msg.event) {
            case 'getObjectsOK': {
                let objects = msg.objects;
                if (objects && objects instanceof Array) {
                    this.canvas.renderOnAddRemove = false;
                    util.enlivenObjects(objects, {
                        reviver: (object, instance) => {
                            (instance as any).hasBorders = false;
                            //console.trace("saved object id: " + (instance as any).id);
                            this.canvas.add(instance as any);
                        }
                    }).then(() => {
                        this.canvas.selection = false;
                        let savedObjects = this.canvas.getObjects();
                        savedObjects.forEach((o) => {
                            o.selectable = false;
                            o.evented = false;
                            o.hasBorders = false;
                            o.hasControls = false;
                            if (!o.isOnScreen()) {
                                o.visible = false;
                            }
                        });
                        this.canvas.renderAll();
                        this.canvas.renderOnAddRemove = true;
                        this.initListeners();
                        this.boardHistory.on();
                    });
                } else {
                    this.initListeners();
                    this.boardHistory.on();
                }
                break;
            }
            case 'saveObjects': {
                let objects = msg.objects;
                if (objects && objects instanceof Array) {
                    this.canvas.renderOnAddRemove = false;
                    util.enlivenObjects(objects, {
                        reviver: (object, instance) => {
                            let localObjects = this.canvas.getObjects().filter((obj) => { return obj.id == (instance as any).id; });
                            let localObject = localObjects[0];
                            if (localObject) {
                                localObject.set({ left: (instance as any).left, top: (instance as any).top });
                                localObject.setCoords();
                            } else {
                                this.canvas.add(instance as any);
                                (instance as FabricObject).selectable = false;
                                (instance as FabricObject).evented = false;
                                (instance as FabricObject).hasBorders = false;
                                (instance as FabricObject).hasControls = false;
                            }
                        }
                    }).then(() => {
                        this.canvas.renderOnAddRemove = true;
                        CanvasUtil.requestRenderAll(this.canvas);
                        /*clearTimeout(this.addNewObjectTimer);
                        this.addNewObjectTimer = setTimeout(() => {
                            this.canvas.renderAll();
                        }, 10000)*/
                    });
                }
                break;
            }
            case 'deleteObjects': {
                let objectsForDelete = msg.objects;
                if (objectsForDelete && objectsForDelete instanceof Array) {
                    this.canvas.renderOnAddRemove = false;
                    let objects = this.canvas.getObjects();
                    for (let i = 0; i < objects.length; i++) {
                        let object = objects[i];
                        for (let j = 0; j < objectsForDelete.length; j++) {
                            if (object.id == objectsForDelete[j]) {
                                this.canvas.remove(object);
                            }
                        }
                    }
                    this.canvas.renderOnAddRemove = true;
                    CanvasUtil.requestRenderAll(this.canvas);
                }
                break;
            }
            case 'mouseMove': {
                //console.trace("mouse move event: " + JSON.stringify(msg.objects));
                this.boardPointers.mouseMove(msg.objects[0]);
                break;
            }
            case 'clientExit': {
                this.boardPointers.deleteMousePointer(msg.objects[0]);
                break;
            }
        }
    }
    wsError(error: any): void {
        console.error("Websocket error", error);
    }

    private static getScreenWidth(): number {
        const { width } = useWindowSize();
        return width.value - 70;
    }
    private static getScreenHeight(): number {
        const { height } = useWindowSize();
        return height.value - 10;
    }

    private calcMinZoomFactor(boardWidth: number, boardHeight: number, screenWidth: number, screenHeight: number): number {
        const { platform } = useDisplay()
        if (platform.value.chrome) {
            return 0.4;
        } else {
            return screenWidth / 1600;
        }
    }

    public addObjectAddeddListener(listener: Listener) {
        this.addListener("object:added", listener);
    };
    public addObjectSelectedListener(listener: Listener) {
        this.addListener("object:selected", listener);
    };
    public addSelectionClearedListener(listener: Listener) {
        this.addListener("selection:cleared", listener);
    };
    public addBoardMoveEnabledListener(listener: Listener) {
        this.addListener("board:move:enabled", listener);
    };
    public addBoardMoveDisabledListener(listener: Listener) {
        this.addListener("board:move:disabled", listener);
    };
    public addBoardUndoListener(listener: Listener) {
        this.addListener("board:undo", listener);
    };
    public addBoardRedoListener(listener: Listener) {
        this.addListener("board:redo", listener);
    };
    public addCanvasResizeListener(listener: Listener) {
        this.addListener("canvas:resize", listener);
    };

    public addObjectScalingListener(listener: Listener) {
        this.addListener("object:scaling", listener);
    };

    public addObjectMovingListener(listener: Listener) {
        this.addListener("object:moving", listener);
    };

    private addListener(eventType: string, listener: Listener) {
        if (listener) {
            if (!this.listenersByEventType.get(eventType)) {
                this.listenersByEventType.set(eventType, []);
            }
            var listeners = this.listenersByEventType.get(eventType);
            listeners!.push(listener);
        }
    };

    private initListeners() {
        var _self = this;
        this.canvas.on<any, any>('object:selected', function (options) {
            var listeners = _self.listenersByEventType.get("object:selected");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('board:objects:added', function (options) {
            if (!_self.boardHistory.inProccess()) {
                var listeners = _self.listenersByEventType.get("board:objects:added");
                if (listeners) {
                    listeners.forEach(function (listener) {
                        listener(options);
                    });
                }
                _self.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': options.objectsAfter }));
            }
        });
        this.canvas.on<any, any>('board:objects:modified', function (options) {
            if (!_self.boardHistory.inProccess()) {
                var listeners = _self.listenersByEventType.get("board:objects:modified");
                if (options.objectsAfter) {
                    if (listeners) {
                        listeners.forEach(function (listener) {
                            listener(options);
                        });
                    }
                    _self.ws.sendMessage(JSON.stringify({ 'event': "saveObjects", 'objects': options.objectsAfter }));
                } else {
                    console.warn("objects:modified: objectsAfter not defined . Skip event for listeners");
                }
            }
        });
        this.canvas.on<any, any>('board:objects:removed', function (options) {
            if (!_self.boardHistory.inProccess()) {
                var listeners = _self.listenersByEventType.get("board:objects:removed");
                if (options.objectsBefore) {
                    if (listeners) {
                        listeners.forEach(function (listener) {
                            listener(options);
                        });
                    }
                    let idsForDelete = Array<string>();
                    options.objectsBefore.forEach((object: any) => {
                        idsForDelete.push(object.id);
                    });
                    _self.ws.sendMessage(JSON.stringify({ 'event': "deleteObjects", 'objects': idsForDelete }));
                } else {
                    console.warn("objects:removed: objectsAfter not defined . Skip event for listeners");
                }

            }
        });
        this.canvas.on('selection:cleared', function (options) {
            var listeners = _self.listenersByEventType.get("selection:cleared");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on('object:scaling', function (options) {
            var listeners = _self.listenersByEventType.get("object:scaling");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on('object:moving', function (options) {
            var listeners = _self.listenersByEventType.get("object:moving");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('canvas:resize', function (options) {
            var listeners = _self.listenersByEventType.get("canvas:resize");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('board:move:enabled', function (options) {
            var listeners = _self.listenersByEventType.get("board:move:enabled");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('board:move:disabled', function (options) {
            var listeners = _self.listenersByEventType.get("board:move:disabled");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('board:undo', function (options) {
            var listeners = _self.listenersByEventType.get("board:undo");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });
        this.canvas.on<any, any>('board:redo', function (options) {
            var listeners = _self.listenersByEventType.get("board:redo");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
            }
        });

    };

    private inactiveAllTool() {
        this.boardMoveTool.inactive();
        this.drawTool.inactive();
        this.lineTool.inactive();
        this.deleteTool.inactive();
        this.moveObjectTool.inactive();
    }

    public setMoveAsActiveTool() {
        this.inactiveAllTool();
        this.activeBoardTool = ActiveBoardTool.Move;
        this.boardMoveTool.active();
    }
    public setDrawAsActiveTool() {
        this.inactiveAllTool();
        this.drawTool.active();
        this.activeBoardTool = ActiveBoardTool.Draw;
    }
    public setDeleteAsActiveTool() {
        this.inactiveAllTool();
        this.activeBoardTool = ActiveBoardTool.Delete;
        this.deleteTool.active();
    }
    public setLineAsActiveTool() {
        this.inactiveAllTool();
        this.activeBoardTool = ActiveBoardTool.Line;
        this.lineTool.active();
    }
    public setMoveObjectAsActiveTool() {
        this.inactiveAllTool();
        this.activeBoardTool = ActiveBoardTool.MoveObject;
        this.moveObjectTool.active();
    }
    public undo() {
        this.boardHistory.undo();
    }
    public redo() {
        this.boardHistory.redo();
    }
    public canUndo(): boolean {
        return this.boardHistory.canUndo();
    }
    public canRedo(): boolean {
        return this.boardHistory.canRedo();
    }
    public doMove() {
        this.boardMoveToFreeSpaceTool.doMove();
    }
    private proccessMouseMove(options: any) {
        let now = Date.now();
        if (now - this.mouseMoveCallbackDebounceTs >= 100) {
            this.mouseMoveCallbackDebounceTs = now;
            this.ws.sendMessage(JSON.stringify({ 'event': "mouseMove", 'objects': [{ x: options.scenePoint.x, y: options.scenePoint.y }] }));
        }
    }
}