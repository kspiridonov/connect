import { Canvas, FabricObject, Path, PencilBrush } from 'fabric'; // browser
import { useWindowSize } from '@vueuse/core'
import Settings from '@/settings/Settings';
import Grid from './Grid';
import BoardMoveTool from './tools/BoardMoveTool';
import BoardScale from './BoardScale';
import BoardHistory from './BoardHistory';
import Keyboard from './Keyboard';
import DrawTool from './tools/DrawTool';
import DeleteTool from './tools/DeleteTool';
import LineTool from './tools/LineTool';
type Listener = (options: any) => void;
export enum ActiveBoardTool {
    Move,
    Draw,
    Delete,
    Line,
    None
};
export default class Board {
    private static instance: Board;
    private canvas: Canvas;
    private boardMoveTool: BoardMoveTool;
    private drawTool: DrawTool;
    private lineTool: LineTool;
    private deleteTool: DeleteTool;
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
        this.boardMoveTool = new BoardMoveTool(this.canvas, Settings.getBoardWidth(), Settings.getBoardHeight());
        this.drawTool = new DrawTool(this.canvas);
        this.lineTool = new LineTool(this.canvas);
        this.deleteTool = new DeleteTool(this.canvas);
        this.boardScale = new BoardScale(this.canvas, this.calcMinZoomFactor(Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight()), Settings.getBoardWidth(), Settings.getBoardHeight(), Board.getScreenWidth(), Board.getScreenHeight(), true, false);
        this.setMoveAsActiveTool();
        this.boardHistory = new BoardHistory(this.canvas);
        Keyboard.init(this.canvas, this.boardHistory);
        this.initListeners();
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

    private inactiveAllTool() {
        this.boardMoveTool.inactive();
        this.drawTool.inactive();
        this.lineTool.inactive();
        this.deleteTool.inactive();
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