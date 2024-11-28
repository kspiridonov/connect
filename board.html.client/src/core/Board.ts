import { Canvas, FabricObject, Path, PencilBrush } from 'fabric'; // browser
import { useWindowSize } from '@vueuse/core'
import Settings from '@/settings/Settings';
import Grid from './Grid';
import BoardMove from './BoardMove';
import BoardScale from './BoardScale';
import BoardHistory from './BoardHistory';
import Keyboard from './Keyboard';
type Listener = (options: any) => void;
export enum ActiveBoardTool {
    Move,
    Draw,
    Delete,
    None
};
export default class Board {
    private static instance: Board;
    private canvas: Canvas;
    private boardMove: BoardMove;
    private boardScale: BoardScale;
    private boardHistory: BoardHistory
    private mouseDownEventTs: number = 0;
    private OBJECT_EDIT_MODE: boolean = false;
    private OBJECT_SELECTION_TIME = 600;
    private activeBoardTool: ActiveBoardTool = ActiveBoardTool.Move;
    private listenersByEventType = new Map<string, Listener[]>();// Map<eventTYpe,[listener]>
    constructor() {
        this.canvas = new Canvas(Settings.getCanvasId(), { width: Board.getScreenWidth(), height: Board.getScreenHeight() });
        Grid.createGrid(Settings.getBoardWidth(), Settings.getBoardHeight(), this.canvas);
        this.boardMove = new BoardMove(this.canvas, Settings.getBoardWidth(), Settings.getBoardHeight());
        this.initOnOffMove();
        this.boardScale = new BoardScale(this.canvas, this.calcMinZoomFactor(Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight()), Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight(), true, false);
        this.setMoveAsActiveTool();
        this.boardHistory = new BoardHistory(this.canvas);
        Keyboard.init(this.canvas, this.boardHistory);
        this.initListeners();
        this.initMouseOverAndOutOnDelete();
    }

    static getInstance(): Board {
        if (!Board.instance) {
            Board.instance = new Board();
        }
        return Board.instance;
    }
    private static getScreenWidth(): number {
        const { width } = useWindowSize();
        return width.value - 70;
    }
    private static getScreenHeight(): number {
        const { height } = useWindowSize();
        return height.value - 10;
    }

    private initOnOffMove() {
        var _self = this;
        this.canvas.on('mouse:down', function (options) {
            _self.mouseDownEventTs = Date.now();
            if (_self.activeBoardTool == ActiveBoardTool.Delete && options.target != null) {
                _self.canvas.remove(options.target);
            }
            else if (!_self.OBJECT_EDIT_MODE && _self.activeBoardTool == ActiveBoardTool.Move) {
                var startPointInScene = _self.canvas.getPointer(options.e);
                _self.boardMove.setEnabled(startPointInScene.x, startPointInScene.y);
                _self.canvas.fire<any>("board:move:enabled", options);
            }
        });
        this.canvas.on('mouse:up', function (options: any) {
            /*if (options.target && options.target.id != Grid.id) {
                if (Date.now() - _self.mouseDownEventTs < _self.OBJECT_SELECTION_TIME) {
                    options.target.selectable = true;
                    _self.OBJECT_EDIT_MODE = true;
                    _self.canvas.setActiveObject(options.target);
                }
            }*/
            _self.boardMove.setDisabled();
            _self.canvas.fire<any>("board:move:disabled", options);
        });
        this.canvas.on<any, any>('scene:moved', function () {
            _self.mouseDownEventTs = 0;
        });
        this.canvas.on('before:selection:cleared', function (options: any) {
            //options.target.selectable = false;
            _self.OBJECT_EDIT_MODE = false;
        });
    };

    private initMouseOverAndOutOnDelete() {
        let _self = this;
        this.canvas.on('mouse:over', function (options) {
            console.debug("Mouse over");
            if (_self.activeBoardTool == ActiveBoardTool.Delete && options.target) {
                if (options.target) {
                    options.target.hasControls = false;
                    options.target.selectable = true;
                    options.target.borderColor = 'red';
                    options.target.hoverCursor='pointer'
                    _self.canvas.setActiveObject(options.target);
                    _self.canvas.renderAll();
                }
            }
        });
        this.canvas.on('mouse:out', function (options) {
            console.debug("Mouse out");
            if (_self.activeBoardTool == ActiveBoardTool.Delete && options.target) {
                if (options.target) {
                    options.target.hasControls = false;
                    options.target.selectable = false;
                    options.target.hoverCursor='default'
                    _self.canvas.discardActiveObject();
                    _self.canvas.renderAll();
                }
            }
        });
    }

    private calcMinZoomFactor(boardWidth: number, boardHeight: number, screenWidth: number, screenHeight: number): number {
        return Math.min(screenWidth / boardWidth, screenHeight / boardHeight);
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
        this.canvas.on<any, any>('object:added', function (options) {
            var listeners = _self.listenersByEventType.get("object:added");
            if (listeners) {
                listeners.forEach(function (listener) {
                    listener(options);
                });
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


    public setMoveAsActiveTool() {
        this.canvas.selection = false;
        this.activeBoardTool = ActiveBoardTool.Move;
        this.canvas.defaultCursor = 'pointer';
        this.canvas.isDrawingMode = false;
    }
    public setDrawAsActiveTool() {
        let _self = this;
        this.canvas.selection = false;
        this.activeBoardTool = ActiveBoardTool.Draw;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = true;
        this.canvas.freeDrawingBrush = new PencilBrush(this.canvas);
        this.canvas.freeDrawingBrush.width = 3;
        this.canvas.freeDrawingBrush.color = '#233f80'
        this.canvas.on('path:created', function (options: any) {
            if (options.path instanceof Path) {
                options.path.selectable = false;
                options.path.evented = false;
            }
            console.debug("Path created");
        });
    }
    public setDeleteAsActiveTool() {
        this.canvas.selection = false;
        this.activeBoardTool = ActiveBoardTool.Delete;
        this.canvas.defaultCursor = 'default';
        this.canvas.isDrawingMode = false;
        let objects = this.canvas.getObjects();
        for (let i = 0; i < objects.length; i++) {
            if ((objects[i] as any).id != Grid.id) {
                //objects[i].selectable = false;
                objects[i].evented = true;
            }
        }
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
}